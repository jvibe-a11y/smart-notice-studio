export const handler = async (event) => {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  };

  const json = (statusCode, payload, extraHeaders = {}) => ({
    statusCode,
    headers: { ...headers, ...extraHeaders },
    body: JSON.stringify(payload),
  });

  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: {
        ...headers,
        Allow: 'POST, OPTIONS',
      },
      body: '',
    };
  }

  if (event.httpMethod !== 'POST') {
    return json(
      405,
      { error: '허용되지 않는 요청 방식이에요. POST 요청만 지원합니다.' },
      { Allow: 'POST, OPTIONS' }
    );
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return json(500, {
      error:
        '서버에 GEMINI_API_KEY 환경 변수가 설정되지 않았어요. Netlify 대시보드 → Site configuration → Environment variables에서 키를 등록한 뒤 재배포해 주세요.',
    });
  }

  const sanitizeText = (msg) => {
    if (typeof msg !== 'string') return '';
    return apiKey ? msg.split(apiKey).join('[REDACTED]') : msg;
  };

  let body;
  try {
    const rawBody = event.isBase64Encoded
      ? Buffer.from(event.body || '', 'base64').toString('utf8')
      : event.body || '';
    if (rawBody.length > 60000) {
      return json(400, {
        error: '요청 데이터가 너무 커요. 프롬프트 길이를 줄여 다시 시도해 주세요.',
      });
    }
    body = JSON.parse(rawBody);
  } catch {
    return json(400, {
      error: '요청 본문(JSON) 형식이 올바르지 않아요.',
    });
  }

  const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
  if (!prompt) {
    return json(400, { error: '프롬프트를 입력해 주세요.' });
  }
  const MAX_PROMPT_LENGTH = 12000;
  if (prompt.length > MAX_PROMPT_LENGTH) {
    return json(400, {
      error: `프롬프트가 너무 길어요. 최대 ${MAX_PROMPT_LENGTH.toLocaleString('ko-KR')}자 이내로 작성해 주세요.`,
    });
  }

  const DEFAULT_MODEL = 'gemini-2.5-flash';
  const MODEL_PATTERN = /^gemini-[a-zA-Z0-9._-]+$/;

  const normalizeModel = (value) =>
    typeof value === 'string' ? value.trim().replace(/^models\//, '') : '';

  const envModel = normalizeModel(process.env.GEMINI_MODEL);
  const requestedModel = normalizeModel(body?.model);

  const model = requestedModel || envModel || DEFAULT_MODEL;
  if (model.length > 80 || !MODEL_PATTERN.test(model)) {
    return json(400, {
      error:
        '허용되지 않는 Gemini 모델 이름이에요. 예: gemini-2.5-flash 형식으로 지정해 주세요.',
    });
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    const upstreamRes = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
      }),
      signal: controller.signal,
    });

    let data = null;
    try {
      data = await upstreamRes.json();
    } catch {
      data = null;
    }

    if (!upstreamRes.ok) {
      const status = upstreamRes.status;
      if (status === 400) {
        return json(400, {
          error:
            'Gemini API 요청이 올바르지 않아요. 프롬프트 내용과 모델 이름을 확인해 주세요.',
        });
      }
      if (status === 401) {
        return json(401, {
          error:
            'Gemini API 키 인증에 실패했어요. Netlify 환경 변수의 GEMINI_API_KEY 값을 확인해 주세요.',
        });
      }
      if (status === 403) {
        return json(403, {
          error:
            'API 키 또는 모델 사용 권한이 없어요. Google AI Studio에서 API 키 권한과 결제·지역 설정을 확인해 주세요.',
        });
      }
      if (status === 404) {
        return json(404, {
          error: `요청한 모델(${model})을 찾을 수 없어요. GEMINI_MODEL 환경 변수를 사용 가능한 모델(예: ${DEFAULT_MODEL})로 변경해 주세요.`,
        });
      }
      if (status === 429) {
        return json(429, {
          error:
            'Gemini API 사용량 한도에 도달했어요. 잠시 후 다시 시도하거나 할당량·결제 설정을 확인해 주세요.',
        });
      }
      return json(500, {
        error: `Gemini 서버 오류가 발생했어요 (HTTP ${status}). 잠시 후 다시 시도해 주세요.`,
      });
    }

    const candidate = data?.candidates?.[0];
    const text = (candidate?.content?.parts || [])
      .filter((p) => typeof p?.text === 'string' && !p.thought)
      .map((p) => p.text)
      .join('\n')
      .trim();

    if (!text) {
      const blockReason = data?.promptFeedback?.blockReason;
      if (blockReason) {
        return json(400, {
          error:
            '안전 정책 또는 입력 제한으로 인해 안내문을 생성하지 못했어요. 표현을 바꿔 다시 시도해 주세요.',
        });
      }
      return json(500, {
        error:
          '응답에 작성된 안내문이 없어요. 프롬프트를 확인한 뒤 다시 시도해 주세요.',
      });
    }

    return json(200, {
      text,
      finishReason: candidate?.finishReason || 'STOP',
      model,
    });
  } catch (err) {
    if (controller.signal.aborted) {
      return json(504, {
        error:
          'Gemini 응답 시간이 초과됐어요. 분량을 줄이거나 잠시 후 다시 시도해 주세요.',
      });
    }
    console.error('[generate] Proxy error:', sanitizeText(err?.message || 'unknown'));
    return json(500, {
      error:
        '서버에서 Gemini API에 연결하는 중 오류가 발생했어요. 잠시 후 다시 시도해 주세요.',
    });
  } finally {
    clearTimeout(timeout);
  }
};
