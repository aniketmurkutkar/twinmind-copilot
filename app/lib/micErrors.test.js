import { describe, expect, it } from 'vitest';
import { MIC_ERROR_MESSAGES, isRecordingSupported, micErrorMessage } from './micErrors';

const domError = (name, message = '') => Object.assign(new Error(message), { name });

describe('micErrorMessage', () => {
  it('maps permission errors to the permission-denied message', () => {
    expect(micErrorMessage(domError('NotAllowedError'))).toBe(MIC_ERROR_MESSAGES.permissionDenied);
    expect(micErrorMessage(domError('SecurityError'))).toBe(MIC_ERROR_MESSAGES.permissionDenied);
  });

  it('maps missing-device errors to the no-device message', () => {
    expect(micErrorMessage(domError('NotFoundError'))).toBe(MIC_ERROR_MESSAGES.noDevice);
  });

  it('maps unsupported errors to the unsupported-browser message', () => {
    expect(micErrorMessage(domError('NotSupportedError'))).toBe(MIC_ERROR_MESSAGES.unsupported);
  });

  it('maps a busy device to the in-use message', () => {
    expect(micErrorMessage(domError('NotReadableError'))).toBe(MIC_ERROR_MESSAGES.inUse);
  });

  it('falls back to a generic message that includes the error text', () => {
    expect(micErrorMessage(domError('AbortError', 'boom'))).toBe(
      `${MIC_ERROR_MESSAGES.generic} boom`
    );
    expect(micErrorMessage(undefined)).toBe(MIC_ERROR_MESSAGES.generic);
  });
});

describe('isRecordingSupported', () => {
  const nav = { mediaDevices: { getUserMedia: () => {} } };

  it('is true when getUserMedia and MediaRecorder exist', () => {
    expect(isRecordingSupported(nav, function MediaRecorder() {})).toBe(true);
  });

  it('is false without getUserMedia or MediaRecorder', () => {
    expect(isRecordingSupported({}, function MediaRecorder() {})).toBe(false);
    expect(isRecordingSupported(nav, undefined)).toBe(false);
  });
});
