# Migrations

Empty for now: the first release starts from an empty database, and `npm run db:indexes` creates the indexes.

From the first change to live data, add one dated script per change here (for example with `migrate-mongo`) and run it at deploy, before the new version starts. Collections shared with the admin panel are changed in the shared data contract first, then in the admin, then here.
