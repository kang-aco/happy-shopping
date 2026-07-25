import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getSpeechRecognition,
  parseVoiceItems,
  type ParsedVoiceItem,
  type SpeechRecognitionLike,
} from '../lib/voice';

export type VoiceStatus = 'idle' | 'listening';

interface Options {
  /** 발화가 끝나 물품이 인식됐을 때 */
  onItems: (items: ParsedVoiceItem[]) => void;
  /** 말은 했지만 물품을 못 알아들었을 때 */
  onEmpty: (transcript: string) => void;
  onError: (message: string) => void;
}

const ERROR_MESSAGES: Record<string, string> = {
  'not-allowed': '마이크 권한이 필요해요. 브라우저 설정에서 허용해 주세요',
  'service-not-allowed': '마이크 권한이 필요해요. 브라우저 설정에서 허용해 주세요',
  'no-speech': '소리가 들리지 않았어요. 다시 한 번 말씀해 주세요',
  'audio-capture': '마이크를 찾을 수 없어요',
  network: '네트워크 문제로 음성인식에 실패했어요',
};

/**
 * 브라우저 내장 음성인식(Web Speech API) 래퍼.
 * 한 번 누르면 한 문장을 듣고 끝나는 방식이라 iOS/안드로이드 모두에서 가장 안정적입니다.
 */
export function useVoiceInput({ onItems, onEmpty, onError }: Options) {
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [transcript, setTranscript] = useState('');
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalRef = useRef('');

  // 콜백이 매 렌더 바뀌어도 인식기는 최신 참조를 쓰도록 합니다.
  const handlers = useRef({ onItems, onEmpty, onError });
  handlers.current = { onItems, onEmpty, onError };

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
  }, []);

  const start = useCallback(() => {
    const Recognition = getSpeechRecognition();
    if (!Recognition) {
      handlers.current.onError('이 브라우저는 음성 입력을 지원하지 않아요');
      return;
    }
    if (recognitionRef.current) return;

    const recognition = new Recognition();
    recognition.lang = 'ko-KR';
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    finalRef.current = '';
    setTranscript('');

    recognition.onstart = () => setStatus('listening');

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const text = result[0]?.transcript ?? '';
        if (result.isFinal) finalRef.current += text;
        else interim += text;
      }
      setTranscript((finalRef.current + interim).trim());
    };

    recognition.onerror = (event) => {
      // abort 는 사용자가 취소한 경우라 알림을 띄우지 않습니다.
      if (event.error === 'aborted') return;
      handlers.current.onError(ERROR_MESSAGES[event.error] ?? '음성을 인식하지 못했어요');
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      setStatus('idle');

      const spoken = finalRef.current.trim();
      setTranscript('');
      if (!spoken) return;

      const items = parseVoiceItems(spoken);
      if (items.length) handlers.current.onItems(items);
      else handlers.current.onEmpty(spoken);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setStatus('idle');
      handlers.current.onError('음성 입력을 시작하지 못했어요');
    }
  }, []);

  // 화면을 벗어나면 마이크를 반드시 놓아줍니다.
  useEffect(() => () => recognitionRef.current?.abort(), []);

  return { status, transcript, start, stop, toggle: () => (status === 'listening' ? stop() : start()) };
}
