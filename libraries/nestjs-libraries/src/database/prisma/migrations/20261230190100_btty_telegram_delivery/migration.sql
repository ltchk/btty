BEGIN;
ALTER TABLE btty_publications DROP CONSTRAINT btty_delivery_target,
  ADD CONSTRAINT btty_delivery_target CHECK (
    "deliveryConfig" = '{}'::jsonb OR COALESCE(
      ("deliveryConfig"->>'mode' IN ('FAKE','MANUAL') AND length("deliveryConfig"->>'recipientKey') > 0)
      OR ("deliveryConfig"->>'mode' = 'TELEGRAM' AND "platformKey" = 'telegram'
          AND kind = 'STANDALONE' AND "integrationId" IS NOT NULL
          AND "deliveryConfig"->>'recipientKey' = 'telegram:' || "integrationId"), false));
ALTER TABLE btty_dispatch_commands DROP CONSTRAINT btty_command_mode,
  ADD CONSTRAINT btty_command_mode CHECK (
    (mode = 'MANUAL' AND status = 'MANUAL_RECORDED') OR mode = 'FAKE' OR
    (mode = 'TELEGRAM' AND "platformKey" = 'telegram' AND "recipientKey" LIKE 'telegram:%'
     AND status <> 'MANUAL_RECORDED'));
ALTER TABLE btty_dispatch_attempts DROP CONSTRAINT btty_attempt_origin,
  ADD CONSTRAINT btty_attempt_origin CHECK (
    (mode = 'FAKE' AND "resultSource" = 'FAKE_API' AND status <> 'MANUAL_RECORDED') OR
    (mode = 'MANUAL' AND "resultSource" = 'USER_CONFIRMATION' AND status = 'MANUAL_RECORDED'
      AND "remoteUrl" IS NOT NULL AND "publishedAt" IS NOT NULL) OR
    (mode = 'TELEGRAM' AND "resultSource" = 'TELEGRAM_API' AND "platformKey" = 'telegram'
      AND status <> 'MANUAL_RECORDED'));
COMMIT;
