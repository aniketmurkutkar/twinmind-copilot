export const MIC_ERROR_MESSAGES = {
  permissionDenied:
    'Microphone access was blocked. Allow microphone permission for this site in your browser settings, then try again.',
  noDevice: 'No microphone was found. Connect an input device and try again.',
  unsupported:
    'This browser does not support audio recording. Try a recent version of Chrome, Edge, Firefox or Safari.',
  inUse: 'The microphone is being used by another application. Close it and try again.',
  generic: 'Could not start the microphone.',
};

/** True when the browser exposes the APIs useAudioRecorder needs. */
export function isRecordingSupported(nav, MediaRecorderCtor) {
  return Boolean(nav?.mediaDevices?.getUserMedia) && typeof MediaRecorderCtor === 'function';
}

/** Map a getUserMedia / MediaRecorder failure to a user-facing message. */
export function micErrorMessage(error) {
  switch (error?.name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return MIC_ERROR_MESSAGES.permissionDenied;
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
      return MIC_ERROR_MESSAGES.noDevice;
    case 'NotSupportedError':
      return MIC_ERROR_MESSAGES.unsupported;
    case 'NotReadableError':
    case 'TrackStartError':
      return MIC_ERROR_MESSAGES.inUse;
    default:
      return error?.message
        ? `${MIC_ERROR_MESSAGES.generic} ${error.message}`
        : MIC_ERROR_MESSAGES.generic;
  }
}
