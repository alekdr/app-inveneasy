import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import { App as CapacitorApp } from '@capacitor/app'

/**
 * Botón/gesto "atrás" de Android: navega hacia atrás dentro de la app.
 * En la pantalla inicial (con el historial vacío) sale de la aplicación.
 */
export default function BackButtonHandler() {
  const navigate = useNavigate()
  const location = useLocation()
  const pathRef = useRef(location.pathname)

  useEffect(() => {
    pathRef.current = location.pathname
  }, [location.pathname])

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return

    const listener = CapacitorApp.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack) {
        navigate(-1)
        return
      }
      if (pathRef.current !== '/') {
        navigate('/', { replace: true })
        return
      }
      void CapacitorApp.exitApp()
    })

    return () => {
      void listener.then((handle) => handle.remove())
    }
  }, [navigate])

  return null
}
