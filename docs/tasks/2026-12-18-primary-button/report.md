# Shared primary button

Adapted the [supplied MIT button](https://uiverse.io/vinodjangid07/curly-crab-71) to the CVA Button primitive and Radix Slot. Attribution is at the top of the primitive, scoped stylesheet and public/nexit-curly-arrow.svg. The stylesheet contains the MIT notice. Added action tokens and stylesheet import in app/globals.css. The pseudo-element preserves the single child contract and accessible label.

Applied the default to primary actions, including the home hero, navigation, service CTAs, contact, auth, store, checkout, cart, resources, profile, reviews and admin actions. Updated existing raw action classes and removed redundant arrows on primary links. Marked cancel and icon actions explicitly where necessary. No blanket button selector. Retained existing labels, destinations and event handlers. Sizes scale the original design, with display available at source dimensions.

## Executed checks

- Edge on localhost port 3000. See evidence/final.txt and eight JPGs. Home page at 390 and 1440 pixels in EN and AR, dark with normal motion and light with reduced motion. Arrays record tag, href, sampled hover color during transition, border width, animation name and duration, arrow scale, document width, action count and overflow list. Large rim reduced from 5px to 3px on press. Motion ran for 0.9 seconds or was suppressed. No measured overflow.
- evidence/forms.txt and login.png cover mobile login, contact and store. Keyboard focus was visible. Disabled behavior was emulated on login, with no form submissions. evidence/variants.txt records React static render checks for primary sizes, other variants, disabled state and single anchor rendering.
- evidence/contrast.txt records calculated white contrast. Kept supplied colors as requested. Small text on hover falls below AA at 3.98:1.
- tsc --noEmit --pretty false returned only the three known diagnostics (types.txt). check-ui-controls.py passed with 181 legacy controls in 34 files (controls.txt).
- No authenticated admin interactions, payment tests, production build or deployment. The build script includes a destructive database push. A repository-wide git diff --check also reported pre-existing whitespace in docs/constitution.md line 23, left untouched.
