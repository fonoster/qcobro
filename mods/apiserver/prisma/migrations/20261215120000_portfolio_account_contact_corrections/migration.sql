-- Contact fields an operator corrected by hand, each with the value the client's file had when it
-- was first corrected. The sync keeps a correction until the file brings another value.
ALTER TABLE "portfolio_accounts" ADD COLUMN "contactCorrections" JSONB NOT NULL DEFAULT '{}';
