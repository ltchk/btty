-- Separate migration: commit enum extensions before using their new values.
ALTER TYPE "BttyPublicationKind" ADD VALUE 'COMMON';
ALTER TYPE "BttyPublicationKind" ADD VALUE 'STANDALONE';
CREATE TYPE "BttyContentType" AS ENUM ('ARTICLE', 'SOCIAL');
