import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { EditorView } from '@tiptap/pm/view'

export interface UploadImageOptions {
  uploadFn: (file: File) => Promise<string>
  allowedTypes?: string[]
  maxFileSize?: number
  onError?: (error: Error) => void
  onSuccess?: (url: string) => void
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    uploadImage: {
      uploadImage: (file: File) => ReturnType
    }
  }
}

export const UploadImage = Extension.create<UploadImageOptions>({
  name: 'uploadImage',

  addOptions() {
    return {
      uploadFn: async () => '',
      allowedTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
      maxFileSize: 10 * 1024 * 1024,
      onError: () => {},
      onSuccess: () => {},
    }
  },

  addCommands() {
    return {
      uploadImage:
        (file) =>
        ({ editor }) => {
          const { uploadFn, allowedTypes, maxFileSize, onError, onSuccess } = this.options

          if (!allowedTypes?.includes(file.type)) {
            onError?.(new Error(`File type ${file.type} not allowed`))
            return false
          }

          if (file.size > (maxFileSize ?? 0)) {
            onError?.(new Error(`File size exceeds ${(maxFileSize ?? 0) / (1024 * 1024)}MB limit`))
            return false
          }

          uploadFn(file)
            .then((url) => {
              editor.chain().focus().setImageBlock({ src: url, alt: file.name }).run()
              onSuccess?.(url)
            })
            .catch((error) => {
              onError?.(error)
            })

          return true
        },
    }
  },

  addProseMirrorPlugins() {
    const { uploadFn, allowedTypes, maxFileSize, onError, onSuccess } = this.options

    return [
      new Plugin({
        key: new PluginKey('uploadImage'),
        props: {
          handleDOMEvents: {
            drop: (view: EditorView, event: DragEvent) => {
              if (!event.dataTransfer) return false

              const files = Array.from(event.dataTransfer.files).filter((file) =>
                allowedTypes?.includes(file.type)
              )

              if (files.length === 0) return false

              event.preventDefault()

              files.forEach((file) => {
                if (file.size > (maxFileSize ?? 0)) {
                  onError?.(new Error(`File ${file.name} exceeds size limit`))
                  return
                }

                uploadFn(file)
                  .then((url) => {
                    const { state, dispatch } = view
                    const { schema } = state
                    const imageNode = schema.nodes.imageBlock?.create({
                      src: url,
                      alt: file.name,
                    })

                    if (imageNode && dispatch) {
                      const tr = state.tr.replaceSelectionWith(imageNode)
                      dispatch(tr)
                    }
                    onSuccess?.(url)
                  })
                  .catch((error) => {
                    onError?.(error)
                  })
              })

              return true
            },
            paste: (view: EditorView, event: ClipboardEvent) => {
              if (!event.clipboardData) return false

              const items = Array.from(event.clipboardData.items).filter((item) =>
                allowedTypes?.includes(item.type)
              )

              if (items.length === 0) return false

              event.preventDefault()

              items.forEach((item) => {
                const file = item.getAsFile()
                if (!file) return

                if (file.size > (maxFileSize ?? 0)) {
                  onError?.(new Error(`File ${file.name} exceeds size limit`))
                  return
                }

                uploadFn(file)
                  .then((url) => {
                    const { state, dispatch } = view
                    const { schema } = state
                    const imageNode = schema.nodes.imageBlock?.create({
                      src: url,
                      alt: file.name,
                    })

                    if (imageNode && dispatch) {
                      const tr = state.tr.replaceSelectionWith(imageNode)
                      dispatch(tr)
                    }
                    onSuccess?.(url)
                  })
                  .catch((error) => {
                    onError?.(error)
                  })
              })

              return true
            },
          },
        },
      }),
    ]
  },
})

export default UploadImage