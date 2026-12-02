// Окружение страниц: мост Android-приложения (android/), старый WebKit, Audio Session API Safari
interface GolosBridge { speak(text: string): void; stopSpeak(): void; setStatus(text: string): void; maxVolume?(): void; setBars?(dark: boolean): void }
interface Window { webkitAudioContext?: typeof AudioContext; GolosApp?: GolosBridge; repeatLast?: () => void }
interface Navigator { audioSession?: {type: string} }
