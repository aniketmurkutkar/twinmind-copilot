/** Where the recorder takes audio from. */
export const AUDIO_SOURCES = {
  mic: 'mic',
  tab: 'tab',
  mix: 'mix',
};

export const AUDIO_SOURCE_LABELS = {
  [AUDIO_SOURCES.mic]: 'Microphone',
  [AUDIO_SOURCES.tab]: 'Tab / system audio',
  [AUDIO_SOURCES.mix]: 'Mic + tab audio',
};

export const TAB_AUDIO_ERROR_MESSAGES = {
  unsupported:
    'This browser cannot capture tab or system audio. Use a recent Chrome or Edge on desktop, or switch the source to Microphone.',
  cancelled: 'Screen sharing was cancelled or blocked, so no tab audio is being captured.',
  noAudioTrack:
    'The shared screen has no audio. Share again and tick "Share tab audio" (or "Share system audio").',
  generic: 'Could not capture tab audio.',
};

/** True when a source needs getDisplayMedia (tab or mixed capture). */
export function usesDisplayAudio(source) {
  return source === AUDIO_SOURCES.tab || source === AUDIO_SOURCES.mix;
}

/** True when a source needs the microphone (mic or mixed capture). */
export function usesMicrophone(source) {
  return source === AUDIO_SOURCES.mic || source === AUDIO_SOURCES.mix;
}

/** True when the browser exposes getDisplayMedia, which tab and mixed capture need. */
export function isDisplayAudioSupported(nav) {
  return typeof nav?.mediaDevices?.getDisplayMedia === 'function';
}

/** Map a getDisplayMedia failure to a user-facing message. */
export function tabAudioErrorMessage(error) {
  switch (error?.name) {
    case 'NotAllowedError':
    case 'AbortError':
      return TAB_AUDIO_ERROR_MESSAGES.cancelled;
    case 'NotSupportedError':
    case 'TypeError':
      return TAB_AUDIO_ERROR_MESSAGES.unsupported;
    default:
      return error?.message
        ? `${TAB_AUDIO_ERROR_MESSAGES.generic} ${error.message}`
        : TAB_AUDIO_ERROR_MESSAGES.generic;
  }
}
