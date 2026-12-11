import { useEffect } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

// Gives every [data-fit] frame the shape of the picture or video inside it (--r = width / height),
// so nothing is cropped or boxed in, whatever file is added later.
export default function useFit(ref) {
  useEffect(() => {
    const root = ref.current
    let timer = 0
    const fit = (media) => {
      const width = media.videoWidth || media.naturalWidth
      const height = media.videoHeight || media.naturalHeight
      const frame = media.closest('[data-fit]')
      if (!frame || !width || !height) return
      frame.style.setProperty('--r', width / height)
      clearTimeout(timer)
      timer = setTimeout(() => ScrollTrigger.refresh(), 150) // the page just changed height
    }
    const loaded = (e) => fit(e.target)
    root.addEventListener('load', loaded, true)
    root.addEventListener('loadedmetadata', loaded, true)
    root.querySelectorAll('[data-fit] img, [data-fit] video').forEach(fit)
    return () => {
      clearTimeout(timer)
      root.removeEventListener('load', loaded, true)
      root.removeEventListener('loadedmetadata', loaded, true)
    }
  }, [ref])
}
