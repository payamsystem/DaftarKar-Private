# Third-party notices and license inventory

This inventory is intentionally marked incomplete until the full dependency and asset audit is performed.

The AGPL-3.0-or-later designation in the root `LICENSE` applies only to project-owned code controlled by Payam System. It does not replace the licenses of third-party packages, generated wrappers, SDKs, fonts, icons, images, or other externally sourced materials.

Before a public binary release, generate and review a complete SBOM for:
- npm production and development dependency trees;
- Cargo direct and transitive dependencies;
- Android Gradle dependencies and SDK components;
- Tauri-generated platform wrappers and native SDKs;
- fonts, icons, illustrations, and other bundled assets.

For each item record its exact version, source, SPDX license identifier, required notice text, modification status, and whether it is bundled into each platform artifact. Preserve the upstream license text and attribution wherever required.

Known example: generated Android Gradle wrapper scripts carry Apache-2.0 notices; those notices must remain intact. This is not a complete inventory.
