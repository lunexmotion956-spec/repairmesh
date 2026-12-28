# Contributing

Use Node 24 and run npm test before and after each change. No npm install step is needed. Use npm start for the local shop workflow.

For bugs, provide reproducible steps, browser and Node versions, expected behavior and observed behavior. Use fictional shop data and remove private details from screenshots. Follow SECURITY.md for confidential reports.

Keep a pull request focused on one change. Add a regression test, update user-facing instructions and check narrow screens for interface changes. Add a new numbered migration for schema changes. Keep old migrations intact and update the test setup to include new ones. Exclude generated builds and runtime data.

Useful first contributions include completing Gujarati and Hindi translations, improving keyboard navigation and adding tests for simultaneous ticket edits.
