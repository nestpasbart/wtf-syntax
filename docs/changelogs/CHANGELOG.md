# Changelog

Format: `## [version or date] - YYYY-MM-DD`

Changes grouped by: `### Added` `### Changed` `### Fixed` `### Removed`

---

## [1.3.2] - 2026-12-17

### Changed
- One question at a time no longer jumps to the next question when an answer is picked; opt in with `auto-advance: true`

## [1.3.1] - 2026-12-17

### Fixed
- Required radio questions showed the error next to every option; now one message under the question

## [1.3.0] - 2026-12-17

### Added
- `layout: one-at-a-time`: one question per screen, with Back/Next, auto-advance on single choice, Enter to continue, skip logic respected, and `form.wtfShowElement()` for editors

## [1.2.0] - 2026-12-17

### Added
- Skip logic: `@if <question> = A | B` / `!=` … `@end` blocks; hidden fields are disabled, skipped in validation and not sent
- Shuffled options: `(shuffle)` on group headers, `~pin` to keep an option at the end; "Other" options are pinned
- Separate storage: `@store <name>` … `@end` with `action-<name>:` endpoints; each set is posted on its own, `thanks:` message
- Google Sheets receiver script in `docs/integrations/google-sheets.gs`

### Changed
- Checkboxes now send their label as value instead of `on`
- Project boilerplate initialised
