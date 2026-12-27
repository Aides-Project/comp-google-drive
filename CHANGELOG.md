# Changelog

**Release pending.** The public Aides build lacks the Google registrations for interactive and Agent sign-in. Google Drive has no signed catalog entry.

## Unreleased

### Changed

- Move both Drive connectors to `connectors/`. The new package requires Aides 0.8.6 or later and keeps interactive and Agent permissions separate.

## 1.1.0

### Added

- Show the status, names and item types from approved Agent searches and metadata checks in temporary private chat cards on the initiating device.
- Require Aides 0.8.3 with chatSummary v1. Cards grant no additional access, open no files and save no copies in chat history.

## 1.0.0

### Added

- Add the Authorized files View in English and Simplified Chinese with current-folder search, pagination, version checks and permission guidance.
- Support approved previews, new copies, compatible Google document exports and verified uploads from the workspace host.
- Separate interactive Google Drive access from private local-model tasks. Limit Agent operations to file name search, metadata and an approved text excerpt.
- Require host service v1, file v1 and the driveView v1 protocol. Sign-in requires a reviewed host registration for each connection.

### Improved

- Explain separate account and file selection for interactive access and private Agent tasks in English and Simplified Chinese.
- Clarify host folder permissions, partial listings, account mismatches and recovery after an interrupted transfer.
