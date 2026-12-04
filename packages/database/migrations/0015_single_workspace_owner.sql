-- A workspace has a single owner: in workspaces with several owners, the earliest stays owner and the others become admins.
UPDATE "member" SET "role" = 'admin'
FROM (
	SELECT "id", row_number() OVER (PARTITION BY "organization_id" ORDER BY "created_at", "id") AS "position"
	FROM "member"
	WHERE "deleted_at" IS NULL AND 'owner' = ANY(string_to_array("role", ','))
) AS "owners"
WHERE "member"."id" = "owners"."id" AND "owners"."position" > 1;--> statement-breakpoint
-- Pending invitations as owner would add a second owner when accepted: they invite an admin instead.
UPDATE "invitation" SET "role" = 'admin' WHERE "status" = 'pending' AND 'owner' = ANY(string_to_array("role", ','));
