"use client"

import { useEffect, useRef, useState } from "react"
import { Download } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

declare global {
  interface Navigator {
    install?: () => Promise<void>
  }
}

export function PwaInstallButton() {
  const [canInstall, setCanInstall] = useState(false)
  const [isInstalling, setIsInstalling] = useState(false)
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null)
  const supportsWebInstallRef = useRef(false)
  const { toast } = useToast()

  useEffect(() => {
    if (typeof window === "undefined") return

    // Already running in standalone/installed mode
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as { standalone?: boolean }).standalone === true
    if (isStandalone) return

    const supportsWebInstall = typeof Navigator !== "undefined" && typeof Navigator.prototype.install === "function"
    supportsWebInstallRef.current = supportsWebInstall
    if (supportsWebInstall) {
      setCanInstall(true)
    }

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault()
      deferredPromptRef.current = event as BeforeInstallPromptEvent
      if (!supportsWebInstallRef.current) {
        setCanInstall(true)
      }
    }

    const handleAppInstalled = () => {
      deferredPromptRef.current = null
      setCanInstall(false)
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt)
    window.addEventListener("appinstalled", handleAppInstalled)

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt)
      window.removeEventListener("appinstalled", handleAppInstalled)
    }
  }, [])

  const handleInstall = async () => {
    if (isInstalling) return
    setIsInstalling(true)

    try {
      if (supportsWebInstallRef.current && typeof navigator.install === "function") {
        await navigator.install()
        setCanInstall(false)
        toast({
          title: "App installed",
          description: "Room Expense Manager has been added to your device.",
        })
      } else if (deferredPromptRef.current) {
        const promptEvent = deferredPromptRef.current
        deferredPromptRef.current = null
        await promptEvent.prompt()
        const { outcome } = await promptEvent.userChoice
        if (outcome === "accepted") {
          setCanInstall(false)
        } else if (!deferredPromptRef.current) {
          setCanInstall(false)
        }
      }
    } catch (error: any) {
      if (error?.name !== "AbortError") {
        console.error("PWA install error:", error)
      }
    } finally {
      setIsInstalling(false)
    }
  }

  return (
    <Button
      variant="outline"
      size="sm"
      hidden={!canInstall}
      aria-disabled={isInstalling || undefined}
      onClick={handleInstall}
      className={canInstall ? "h-9 gap-1.5" : "hidden"}
    >
      <Download className="h-4 w-4" />
      <span className="hidden sm:inline">Install App</span>
      <span className="sm:hidden">Install</span>
    </Button>
  )
}
