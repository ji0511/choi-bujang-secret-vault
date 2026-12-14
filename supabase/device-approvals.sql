-- 기존 device_approvals 테이블은 유지
-- 기기 개인키는 DB에 저장하지 않는다.

ALTER TABLE public.device_approvals
ADD COLUMN IF NOT EXISTS credential_id TEXT;

ALTER TABLE public.device_approvals
ADD COLUMN IF NOT EXISTS credential_public_key TEXT;

ALTER TABLE public.device_approvals
ADD COLUMN IF NOT EXISTS sign_count BIGINT NOT NULL DEFAULT 0;

ALTER TABLE public.device_approvals
ADD COLUMN IF NOT EXISTS transports TEXT[] NOT NULL DEFAULT '{}';

-- 한 계정에서 같은 WebAuthn 인증기를 중복 등록하지 않도록 한다.
CREATE UNIQUE INDEX IF NOT EXISTS
device_approvals_credential_uidx
ON public.device_approvals(owner_id, credential_id)
WHERE credential_id IS NOT NULL;

-- WebAuthn 일회용 챌린지
CREATE TABLE IF NOT EXISTS public.webauthn_challenges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    owner_id UUID NOT NULL
        REFERENCES auth.users(id) ON DELETE CASCADE,

    purpose TEXT NOT NULL
        CHECK (purpose IN ('registration', 'authentication')),

    challenge TEXT NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS
webauthn_challenges_owner_purpose_idx
ON public.webauthn_challenges(owner_id, purpose, created_at DESC);

ALTER TABLE public.webauthn_challenges ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.device_approvals
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE
ON public.device_approvals
TO service_role;

REVOKE ALL ON public.webauthn_challenges
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, DELETE
ON public.webauthn_challenges
TO service_role;

-- 인증 챌린지를 한 번만 사용할 수 있도록 원자적으로 소비한다.
CREATE OR REPLACE FUNCTION public.consume_webauthn_challenge(
    p_owner_id UUID,
    p_purpose TEXT
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_id UUID;
    v_challenge TEXT;
BEGIN
    SELECT id, challenge
    INTO v_id, v_challenge
    FROM public.webauthn_challenges
    WHERE owner_id = p_owner_id
      AND purpose = p_purpose
      AND expires_at > now()
    ORDER BY created_at DESC
    LIMIT 1
    FOR UPDATE;

    IF v_id IS NULL THEN
        RETURN NULL;
    END IF;

    DELETE FROM public.webauthn_challenges
    WHERE id = v_id;

    RETURN v_challenge;
END;
$$;

REVOKE ALL ON FUNCTION
public.consume_webauthn_challenge(UUID, TEXT)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.consume_webauthn_challenge(UUID, TEXT)
TO service_role;