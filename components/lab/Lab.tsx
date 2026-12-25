import { AdaptDemo } from "./AdaptDemo";
import { LabSection } from "./LabSection";
import { LearnDemo } from "./LearnDemo";
import { NameScene } from "./NameScene";
import { ReasonDemo } from "./ReasonDemo";

/** The three fields of computational intelligence, each one running live. */
export function Lab() {
  return (
    <>
      <LabSection id="learn" cue="lab-neural" word="Learn" tone="text-cobalt" title="Teach a neural network to draw" demo={<LearnDemo />}>
        <p>It starts out guessing. Each round it checks a few dots, sees which it got wrong, and adjusts itself a little. Add your own dots and it has to learn those too.</p>
      </LabSection>
      <LabSection id="reason" cue="lab-fuzzy" word="Reason" tone="text-azure" title="Balance a pole with fuzzy logic" demo={<ReasonDemo />} flip>
        <p>There is no formula here, only 25 rules about things being a bit left or very right, and several can be half true at once. Shove the pole, or drag it, and watch which ones light up.</p>
      </LabSection>
      <LabSection id="adapt" cue="lab-evolve" word="Adapt" tone="text-amber" title="Breed darts that find the way" demo={<AdaptDemo />}>
        <p>Nobody tells the darts where the target is. The ones that get closest have children, with small random changes. Move the target or a wall and they work it out again.</p>
      </LabSection>
      <NameScene />
    </>
  );
}
