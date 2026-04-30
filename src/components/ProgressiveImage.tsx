import React, { useState } from 'react';
import { cn } from '../lib/utils';

interface ProgressiveImageProps {
  src: string;
  placeholder?: string;
  className?: string;
  alt?: string;
}

export function ProgressiveImage({ src, placeholder, className, alt }: ProgressiveImageProps) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState(false);

  return (
    <div className={cn("relative overflow-hidden bg-zinc-900/50", className)}>
      {placeholder && !isLoaded && !error && (
        <img 
          src={placeholder} 
          className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-50" 
          alt="" 
          aria-hidden="true"
        />
      )}
      
      <img
        src={src}
        onLoad={() => setIsLoaded(true)}
        onError={() => setError(true)}
        className={cn(
          "w-full h-full object-cover transition-all duration-700 ease-out",
          isLoaded ? "opacity-100 scale-100 blur-0" : "opacity-0 scale-105 blur-sm",
          error && "hidden"
        )}
        alt={alt || ""}
        referrerPolicy="no-referrer"
      />

      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950 text-zinc-800 p-4 text-center">
           <div className="w-12 h-12 rounded-full border border-zinc-900 flex items-center justify-center mb-2">
             <span className="font-black text-xl italic uppercase tracking-tighter">!</span>
           </div>
           <p className="text-[8px] font-black uppercase tracking-widest opacity-40">Media_Not_Found</p>
        </div>
      )}
    </div>
  );
}
