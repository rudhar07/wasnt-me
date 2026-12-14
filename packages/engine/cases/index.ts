import type { Case } from '../src/types';
import { maggi } from './maggi';
import { postmortem } from './postmortem';
import { shaadi } from './shaadi';
import { stolenProof } from './stolen-proof';
import { groupProject } from './group-project';

/**
 * Registry of playable cases. Adding a case = adding a data file next to this one
 * and listing it here. No engine code changes needed.
 */
export const CASES: readonly Case[] = [postmortem, maggi, stolenProof, shaadi, groupProject];
