import { describe, expect, it } from 'vitest';
import {
  AUDIO_SOURCES,
  AUDIO_SOURCE_LABELS,
  TAB_AUDIO_ERROR_MESSAGES,
  isDisplayAudioSupported,
  tabAudioErrorMessage,
  usesDisplayAudio,
  usesMicrophone,
} from './audioSources';

const domError = (name, message = '') => Object.assign(new Error(message), { name });

describe('audio source helpers', () => {
  it('has a label for every source', () => {
    for (const source of Object.values(AUDIO_SOURCES)) {
      expect(AUDIO_SOURCE_LABELS[source]).toBeTruthy();
    }
  });

  it('knows which sources need the microphone and which need display capture', () => {
    expect(usesMicrophone(AUDIO_SOURCES.mic)).toBe(true);
    expect(usesDisplayAudio(AUDIO_SOURCES.mic)).toBe(false);

    expect(usesMicrophone(AUDIO_SOURCES.tab)).toBe(false);
    expect(usesDisplayAudio(AUDIO_SOURCES.tab)).toBe(true);

    expect(usesMicrophone(AUDIO_SOURCES.mix)).toBe(true);
    expect(usesDisplayAudio(AUDIO_SOURCES.mix)).toBe(true);
  });
});

describe('isDisplayAudioSupported', () => {
  it('is true only when getDisplayMedia is a function', () => {
    expect(isDisplayAudioSupported({ mediaDevices: { getDisplayMedia: () => {} } })).toBe(true);
    expect(isDisplayAudioSupported({ mediaDevices: { getUserMedia: () => {} } })).toBe(false);
    expect(isDisplayAudioSupported({})).toBe(false);
    expect(isDisplayAudioSupported(undefined)).toBe(false);
  });
});

describe('tabAudioErrorMessage', () => {
  it('maps a cancelled or blocked share to the cancelled message', () => {
    expect(tabAudioErrorMessage(domError('NotAllowedError'))).toBe(TAB_AUDIO_ERROR_MESSAGES.cancelled);
    expect(tabAudioErrorMessage(domError('AbortError'))).toBe(TAB_AUDIO_ERROR_MESSAGES.cancelled);
  });

  it('maps unsupported errors to the unsupported message', () => {
    expect(tabAudioErrorMessage(domError('NotSupportedError'))).toBe(
      TAB_AUDIO_ERROR_MESSAGES.unsupported
    );
    expect(tabAudioErrorMessage(new TypeError('audio not supported'))).toBe(
      TAB_AUDIO_ERROR_MESSAGES.unsupported
    );
  });

  it('falls back to a generic message that includes the error text', () => {
    expect(tabAudioErrorMessage(domError('InvalidStateError', 'boom'))).toBe(
      `${TAB_AUDIO_ERROR_MESSAGES.generic} boom`
    );
    expect(tabAudioErrorMessage(undefined)).toBe(TAB_AUDIO_ERROR_MESSAGES.generic);
  });
});
