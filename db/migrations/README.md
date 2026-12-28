# Migrations

Empty for now: the first release starts from an empty database, and `npm run db:indexes` creates the indexes.

From the first change to live data, add one dated script per change here (for example with `migrate-mongo`) and run it at deploy, before the new version starts. This repository is the only place that changes the schema; the admin app reads the same collections.
