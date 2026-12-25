import type { Sentence, Words } from "../check";
import type { Facts } from "../facts";
import { capitalize, categoryWords, list, theAgent } from "./phrases";

export const blockedCategory = ({ request }: Facts): Words => ({
  finding: () => `This falls under ${categoryWords(request.category)}, which the policy blocks for every agent.`,
  headline: () => `Blocked category: ${categoryWords(request.category)}`,
});

export const openCategory = ({ request }: Facts): Sentence => () =>
  `The policy does not block ${categoryWords(request.category)}.`;

export const frozen = ({ agent }: Facts): Words => ({
  finding: () => `${capitalize(theAgent(agent))} is frozen and cannot buy anything until someone unfreezes it.`,
  headline: () => "Agent is frozen",
});

export const inScope = ({ agent, request }: Facts): Sentence => () =>
  `${agent.owner.name} lets ${theAgent(agent)} buy ${categoryWords(request.category)}.`;

export const outOfScope = ({ agent, request }: Facts): Words => ({
  finding: () => {
    const wanted = categoryWords(request.category);
    const allowed = list(agent.allowedCategories.map(categoryWords));
    return allowed
      ? `${agent.owner.name} lets ${theAgent(agent)} buy ${allowed}, but not ${wanted}.`
      : `${agent.owner.name} has not allowed ${theAgent(agent)} to buy anything yet, including ${wanted}.`;
  },
  headline: () => `Outside what ${theAgent(agent)} may buy`,
});
