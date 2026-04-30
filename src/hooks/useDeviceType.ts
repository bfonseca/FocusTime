import { useState, useEffect } from 'react';

export function useDeviceType() {
  const [isMobile, setIsMobile] = useState<boolean>(false);

  useEffect(() => {
    const checkDevice = () => {
      const userAgent = navigator.userAgent || navigator.vendor || (window as any).opera;
      
      // Check for common mobile patterns in user agent
      const mobileRegex = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i;
      const isMobileUA = mobileRegex.test(userAgent);
      
      // Check for touch capability
      const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      
      // Logic: If it's a mobile UA OR it's a relatively small screen with touch
      // We also consider iPads as mobile devices
      setIsMobile(isMobileUA || (hasTouch && window.innerWidth <= 1024));
    };

    checkDevice();
    
    // We don't want to switch to mobile layout just by resizing on desktop
    // But we might want to check again if orientation changes on tablet/mobile
    window.addEventListener('orientationchange', checkDevice);
    
    return () => window.removeEventListener('orientationchange', checkDevice);
  }, []);

  return { isMobile };
}
