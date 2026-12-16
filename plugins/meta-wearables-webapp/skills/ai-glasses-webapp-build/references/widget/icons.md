# Header icons

Every card opens with an icon. Pick the catalog name whose **meaning** matches what the app is for,
then draw a simple 24dp inline SVG that expresses that meaning. Match against the description
column, not merely the identifier.

```html
<div><svg class="icon" data-icon="airplane_outline_24" width="24" height="24" viewBox="0 0 24 24"><polyline points="3,13 21,8 14,15 14,20 11,17 8,19 9,15 3,13" fill="none" stroke="#FFFFFF" stroke-width="2" /></svg></div>
```

`data-icon` is semantic metadata today; the inline SVG is what renders. The translator supports
only `line`, `rect`, `circle`, `polyline`, and `text`. It does not draw `path`, `g`, masks, or
gradients. Keep the geometry simple enough to read at 24dp.

The SVG must be wrapped in one plain `div` when placed in the header row. Without that wrapper the
row mapper discards its dimensions and it expands across the card. Use explicit `width="24"`,
`height="24"`, and `viewBox="0 0 24 24"`.

If no catalog name fits, use `circle_outline_24`; do not invent one. A single monochrome Unicode
glyph is allowed only as a compatibility fallback. Never use colour emoji or a glyph that looks
like a control.

`circle_outline_24` is metadata fallback, not permission to draw an empty circle as the visible
icon. The SVG itself should contain a recognizable symbol whenever the card has a recognizable
category. Use a neutral mark only for genuinely generic status. Do not substitute a misleading
metaphor merely because its catalog name exists.

## Tested SVG recipes

Reuse these geometries when the concept fits. They are intentionally simple at 24dp and use only
primitives the native SVG mapper draws.

```html
<!-- clock / time -->
<svg class="icon" data-icon="clock_outline_24" width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="#FFFFFF" stroke-width="2" /><line x1="12" y1="7" x2="12" y2="12" stroke="#FFFFFF" stroke-width="2" /><line x1="12" y1="12" x2="16" y2="14" stroke="#FFFFFF" stroke-width="2" /></svg>

<!-- package / contained object -->
<svg class="icon" data-icon="square_outline_24" width="24" height="24" viewBox="0 0 24 24"><line x1="4" y1="6" x2="20" y2="6" stroke="#FFFFFF" stroke-width="2" /><line x1="20" y1="6" x2="20" y2="20" stroke="#FFFFFF" stroke-width="2" /><line x1="20" y1="20" x2="4" y2="20" stroke="#FFFFFF" stroke-width="2" /><line x1="4" y1="20" x2="4" y2="6" stroke="#FFFFFF" stroke-width="2" /><polyline points="4,10 12,14 20,10" fill="none" stroke="#FFFFFF" stroke-width="2" /><line x1="12" y1="14" x2="12" y2="20" stroke="#FFFFFF" stroke-width="2" /></svg>

<!-- health / dose -->
<svg class="icon" data-icon="plus_circle_outline_24" width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="#FFFFFF" stroke-width="2" /><line x1="12" y1="8" x2="12" y2="16" stroke="#FFFFFF" stroke-width="2" /><line x1="8" y1="12" x2="16" y2="12" stroke="#FFFFFF" stroke-width="2" /></svg>

<!-- sleep / recovery -->
<svg class="icon" data-icon="wristband_z_outline_24" width="24" height="24" viewBox="0 0 24 24"><circle cx="11" cy="12" r="7" fill="none" stroke="#FFFFFF" stroke-width="2" /><circle cx="15" cy="9" r="7" fill="#25272C" /><polyline points="16,5 20,5 16,9 20,9" fill="none" stroke="#FFFFFF" stroke-width="2" /></svg>

<!-- alert / incident -->
<svg class="icon" data-icon="bug_outline_24" width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="13" r="6" fill="none" stroke="#FFFFFF" stroke-width="2" /><line x1="8" y1="7" x2="6" y2="4" stroke="#FFFFFF" stroke-width="2" /><line x1="16" y1="7" x2="18" y2="4" stroke="#FFFFFF" stroke-width="2" /><line x1="4" y1="13" x2="6" y2="13" stroke="#FFFFFF" stroke-width="2" /><line x1="18" y1="13" x2="20" y2="13" stroke="#FFFFFF" stroke-width="2" /></svg>

<!-- trend / ordered metric -->
<svg class="icon" data-icon="chart_line_filled_24" width="24" height="24" viewBox="0 0 24 24"><polyline points="3,18 8,13 12,15 20,6" fill="none" stroke="#FFFFFF" stroke-width="2" /><line x1="3" y1="20" x2="21" y2="20" stroke="#FFFFFF" stroke-width="2" /></svg>
```

The sleep recipe uses the card surface colour to cut a crescent; confirm that colour if the host
material changes. A recipe is a starting point, not a reason to relabel an unrelated icon.

**Prefer a `filled` variant where one exists.** The first-party card headers are filled — the news
widget draws `newspaper_stacked_filled_32` — and filled reads noticeably heavier and richer at
header size. Most of this catalog is `outline` for historical reasons; that is not a
recommendation. Where both exist, take filled for the header.

| Icon | Use it for |
|---|---|
| `_10_arrow_clockwise_outline_24` | media playback control |
| `_10_arrow_counterclockwise_outline_24` | media playback control |
| `_15_arrow_clockwise_outline_24` | media playback control |
| `_15_arrow_counterclockwise_outline_24` | media playback control |
| `_1_arrow_counterclockwise_filled_24` | media playback control |
| `_30_arrow_clockwise_outline_24` | media playback control |
| `_30_arrow_counter_clockwise_outline_24` | media playback control |
| `airplane_outline_24` | flight, travel, airplane mode |
| `android_chat_outline_24` | generic messaging |
| `arrow_bent_right_diamond_outline_24` | branch / fork |
| `arrow_clockwise_filled_24` | refresh, reload, redo |
| `arrow_counterclockwise_outline_24` | undo, rewind |
| `arrow_down_left_video_camera_outline_24` | incoming video call |
| `arrow_left_dropper_outline_24` | pick / sample |
| `arrow_left_swooped_outline_24` | return / back |
| `arrow_right_dropper_outline_24` | pick / sample |
| `arrow_up_right_video_camera_outline_24` | outgoing video call |
| `arrow_up_tall_outline_24` | back to top, scroll up |
| `aspect_ratio_filled_24` | image / video framing |
| `avatar_off_outline_24` | generic person silhouette with slash |
| `avatar_outline_24` | generic person silhouette |
| `basketball_outline_24` | sport / leisure |
| `battery_horizontal_50_charging_outline_24` | 50%, charging |
| `battery_horizontal_empty_charging_outline_24` | empty, charging |
| `battery_horizontal_empty_outline_24` | empty |
| `battery_horizontal_full_charging_outline_24` | full, charging |
| `battery_horizontal_full_outline_24` | full |
| `battery_horizontal_low_outline_24` | low |
| `battery_horizontal_mid_full_outline_24` | mid-to-full |
| `battery_horizontal_mid_outline_24` | mid |
| `bell_outline_24` | notifications |
| `bug_outline_24` | defects, debugging, issues |
| `bullet_list_outline_24` | Bullet list |
| `calendar_outline_24` | schedule, dates, events |
| `camera_outline_24` | capture photo |
| `car_front_view_outline_24` | Car front view |
| `caret_down_outline_24` | small directional indicator |
| `caret_left_outline_24` | small directional indicator |
| `caret_right_outline_24` | small directional indicator |
| `caret_up_outline_24` | small directional indicator |
| `cart_outline_24` | Cart |
| `chart_line_filled_24` | markets, prices, trends — filled, matches the first-party header weight |
| `chart_line_outline_24` | Chart line |
| `checkmark_circle_outline_24` | confirmed / verified |
| `checkmark_outline_24` | done, success, confirmation |
| `circle_outline_24` | placeholder, status dot |
| `clock_outline_24` | time, alarm, history |
| `cloud_lightning_outline_24` | thunderstorm |
| `cloud_outline_24` | weather, sync, storage |
| `envelope_open_outline_24` | Envelope open |
| `eye_outline_24` | view, visibility, preview |
| `flag_filled_24` | report, mark |
| `fork_knife_outline_24` | food, dining |
| `gear_outline_24` | settings |
| `graduation_cap_outline_24` | education, learning |
| `hashtag_outline_24` | tags, topics |
| `headphones_outline_24` | audio |
| `heart_outline_24` | favorite, love, like |
| `house_outline_24` | home, residence |
| `microphone_outline_24` | voice input, recording |
| `multiplier_0_5x_filled_24` | 0 5x |
| `multiplier_1_5x_filled_24` | 1 5x |
| `multiplier_1x_filled_24` | 1x |
| `multiplier_2x_filled_24` | 2x |
| `music_note_outline_24` | audio, music |
| `newspaper_stacked_filled_24` | news, headlines, articles, a reading feed — filled, the metaphor and weight the first-party "Top headlines" card uses |
| `newspaper_stacked_outline_24` | news, headlines, articles, a feed of posts — the lighter outline variant |
| `pencil_outline_24` | edit, write |
| `person_circle_outline_24` | Person circle |
| `person_outline_24` | single user, profile |
| `phone_outline_24` | call |
| `phone_slash_outline_24` | call muted / blocked |
| `pin_outline_24` | pin to location, fix in place |
| `plus_circle_outline_24` | add new |
| `plus_outline_24` | add, increment, create |
| `question_circle_filled_24` | help, FAQ |
| `square_outline_24` | placeholder |
| `small_triangle_up_filled_24` | trend rising — the direction marker beside a delta |
| `small_triangle_down_filled_24` | trend falling — the direction marker beside a delta |
| `star_outline_24` | favorite, rating, featured |
| `swipe_backward_cropped_filled_24` | backward cropped |
| `swipe_backward_cropped_lh_filled_24` | backward cropped lh |
| `swipe_forward_cropped_filled_24` | forward cropped |
| `swipe_forward_cropped_lh_filled_24` | forward cropped lh |
| `swipe_squiggle_cropped_filled_24` | squiggle cropped |
| `swipe_squiggle_cropped_lh_filled_24` | squiggle cropped lh |
| `swipe_squiggle_filled_24` | squiggle |
| `swipe_squiggle_lh_filled_24` | squiggle lh |
| `tap_index_thumb_cropped_filled_24` | index thumb cropped |
| `tap_index_thumb_cropped_lh_filled_24` | index thumb cropped lh |
| `thermometer_filled_24` | temperature |
| `thumb_swipe_left_right_cropped_filled_24` | left right cropped |
| `thumb_swipe_left_right_cropped_lh_filled_24` | left right cropped lh |
| `thumb_swipe_right_cropped_filled_24` | right cropped |
| `thumb_swipe_right_cropped_lh_filled_24` | right cropped lh |
| `thumb_swipe_up_cropped_filled_24` | up cropped |
| `thumb_swipe_up_cropped_lh_filled_24` | up cropped lh |
| `train_outline_24` | Train |
| `tree_outline_24` | outdoors, environment |
| `us_dollar_circle_filled_24` | money, currency, price — filled |
| `triangle_left_vertical_line_outline_24` | triangle left vertical line |
| `triangle_right_circle_outline_24` | triangle right circle |
| `triangle_right_outline_24` | triangle right |
| `triangle_right_vertical_line_outline_24` | triangle right vertical line |
| `trophy_outline_24` | achievement, win |
| `video_camera_outline_24` | record video |
| `wristband_slash_outline_24` | slash |
| `wristband_status_outline_24` | status |
| `wristband_z_outline_24` | z |
| `zoo_outline_24` | animals, themed surface |
