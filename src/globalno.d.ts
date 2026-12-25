/** Datum i oznaka poslednje izmene. Upisuje ih vite.config.ts. */
declare const VERZIJA: string;

/** Još nije u standardnim tipovima, jer ga ima samo Chrome i pregledači od njega. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
}
interface WindowEventMap {
  beforeinstallprompt: BeforeInstallPromptEvent;
}
