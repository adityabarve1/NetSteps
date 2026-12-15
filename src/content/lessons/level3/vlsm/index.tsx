import type { Lesson } from '@/content/types';
import { VLSM_PLAN_LAB_ID, VlsmPlanLab } from './lab';
import { quiz } from './quiz';
import { EqualSizesDeeper, TheProblem } from './s1-problem';
import { TheIdea } from './s2-idea';
import { LargestFirstDeeper, TheRecipe } from './s3-recipe';
import { SummaryDeeper, WorkedPlan } from './s4-plan';
import { RouterLinks, SlashThirtyOneDeeper } from './s5-links';
import { PlanningDeeper, RoomToGrow } from './s6-growth';
import { CommonMistakes, PlanChecklistDeeper } from './s7-mistakes';
import { VLSM_PLAN_SIM_ID } from './sim';
import { TryIt } from './try';
import { CheatSheet, WhyItMatters } from './wrapUp';

// Lesson 3.3 "VLSM". This file only assembles the parts, in the order of spec
// section 7; each part lives in its own file. There is no "On your own
// computer" part: this is a design lesson, so `realComputer` is left out.
const lesson: Lesson = {
  id: 'l3-vlsm',
  hook: 'A company needs one network for 100 computers, one for 50, one for 10, and two tiny ones for the cables between routers. Cut the address space into equal pieces and it will not fit. So how do you give every subnet exactly the size it needs?',
  analogy: (
    <>
      <p>
        Think of packing a delivery van with boxes of different sizes. If you
        put the small boxes in first, the big box no longer fits flat and you
        waste space around the small ones. If you load the biggest box first and
        then the next biggest, each box fits snugly against the one before it.
        VLSM works the same way with blocks of addresses.
      </p>
      <p>
        Where the comparison stops working: a box can have any size and sit
        anywhere in the van. An address block can only have 2, 4, 8, 16 and so
        on addresses, and it must start at a multiple of its own size. Also, you
        cannot squeeze a block, so a need that is one host over a block size
        takes the next size up.
      </p>
    </>
  ),
  sections: [
    {
      id: 'one-size-for-everyone',
      title: 'The problem: one size for every subnet',
      body: <TheProblem />,
      deeper: [
        {
          title: 'When equal-sized subnets are the right choice',
          body: <EqualSizesDeeper />,
        },
      ],
    },
    {
      id: 'the-vlsm-idea',
      title: 'The VLSM idea: a different prefix for each subnet',
      body: <TheIdea />,
    },
    {
      id: 'the-recipe',
      title: 'The recipe: add 2, round up, largest first, place',
      body: <TheRecipe />,
      deeper: [
        {
          title: 'Why placing the largest block first works',
          body: <LargestFirstDeeper />,
        },
      ],
    },
    {
      id: 'worked-plan',
      title: 'A worked plan: six subnets in one /24',
      body: <WorkedPlan />,
      deeper: [
        {
          title: 'How the plan joins back into one route',
          body: <SummaryDeeper />,
        },
      ],
    },
    {
      id: 'router-links',
      title: 'Links between routers: /30 and /31',
      body: <RouterLinks />,
      deeper: [
        {
          title: 'The same plan with /31 links',
          body: <SlashThirtyOneDeeper />,
        },
      ],
    },
    {
      id: 'room-to-grow',
      title: 'Leaving room to grow',
      body: <RoomToGrow />,
      deeper: [
        {
          title: 'How address plans are kept in real networks',
          body: <PlanningDeeper />,
        },
      ],
    },
    {
      id: 'common-mistakes',
      title: 'Common mistakes and myths about VLSM',
      body: <CommonMistakes />,
      deeper: [
        {
          title: 'A checklist for a finished plan',
          body: <PlanChecklistDeeper />,
        },
      ],
    },
  ],
  primarySimulationId: VLSM_PLAN_SIM_ID,
  tryIt: <TryIt />,
  labs: [
    {
      id: VLSM_PLAN_LAB_ID,
      title: 'VLSM planning',
      render: ({ onDone }) => <VlsmPlanLab onDone={onDone} />,
    },
  ],
  whyItMatters: <WhyItMatters />,
  quiz,
  recap: {
    oneLine:
      'VLSM gives each subnet the smallest block that holds its hosts plus 2, places the blocks largest first, and lets one parent network carry subnets of many sizes.',
    takeaways: [
      'Add 2 to every host count, then round up to a power of two. That block size gives the prefix: 128 is a /25, 64 is a /26.',
      'Place the largest block first, each at the next free address that is a multiple of its own size. Blocks of equal size keep the order you listed them.',
      'Blocks never overlap, and a plan fits when the block sizes add up to at most the parent. Leave free space for growth.',
      'A link between two routers needs two addresses: a /30, or a /31 where both ends support it.',
      'Routers must be told each prefix length, so VLSM needs a classless way of sharing routes.',
    ],
    cheatSheet: <CheatSheet />,
  },
  glossary: [
    'requirement',
    'address-waste',
    'flsm',
    'vlsm',
    'address-block',
    'default-gateway',
    'address-plan',
    'point-to-point-link',
  ],
};

export default lesson;
