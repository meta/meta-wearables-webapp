# Review a widget's visual quality

First validate the fragments for all four states. If a compatible device is available, capture normal, empty, stale and error states at the intended size. When there's a reviewer, give them the images and a short list of source facts and timestamps. Don't tell them what to look for before asking what the card communicates. Use synthetic data in examples and screenshots.

1. **Answer:** Can the reviewer say what changed, what matters, or what to do next after a brief look? Ask them to read out the most prominent value and its subject.
2. **Integrity:** Are the visible values backed by the facts? Does the card keep the useful qualifier, timing or identity needed to interpret them? Does the fallback admit missing or expired information rather than inventing it?
3. **Readability:** The icon and title should read as one header. Check clipped or wrapped text, alignment of recurring rows, balanced use of the width, and consistent spacing across states.
4. **Treatment:** A bar, chart, colour or diagram should encode real information the wearer needs. Remove decoration, fake controls and misleading semantic colour.
5. **Handoff:** Select the card and verify that it opens the intended app screen, including the sign-in path if applicable.

Fix concrete issues and rerun the fragment checks and the affected visual checks. If no native preview or reviewer is available, use the same rubric to inspect the output and report that device rendering or independent review was not verified. Passing the fragment checker is not a visual-quality verdict.
