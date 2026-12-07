import { useEffect, useState } from 'react'
import { getOnlineStatus, subscribeNetworkStatus } from '../services/offline'

export function useNetworkStatus(): boolean {
  const [online, setOnline] = useState<boolean>(() => getOnlineStatus())

  useEffect(() => {
    return subscribeNetworkStatus(setOnline)
  }, [])

  return online
}
