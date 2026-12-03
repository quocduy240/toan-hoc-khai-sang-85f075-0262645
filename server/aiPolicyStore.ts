import fs from 'node:fs';
import path from 'node:path';
import {
  AiGovernancePolicy,
  createDefaultAiGovernancePolicy,
  normalizeAiGovernancePolicy,
} from '../src/core/policy/aiGovernancePolicy.ts';
import { writeJsonFileAtomic } from './securityGuard.ts';

const POLICY_STORE_PATH = path.resolve(process.cwd(), '.tks-ai-policy.json');

export function loadLocalAiGovernancePolicy(): AiGovernancePolicy {
  try {
    if (fs.existsSync(POLICY_STORE_PATH)) {
      const raw = JSON.parse(fs.readFileSync(POLICY_STORE_PATH, 'utf8'));
      return normalizeAiGovernancePolicy(raw);
    }
  } catch {
    // Fall back to deterministic default
  }
  return createDefaultAiGovernancePolicy();
}

export function saveLocalAiGovernancePolicy(
  input: unknown,
  updatedBy: string
): AiGovernancePolicy {
  const prev = loadLocalAiGovernancePolicy();
  const baseObj = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  const next = normalizeAiGovernancePolicy(
    {
      ...baseObj,
      updatedBy,
      updatedAt: new Date().toISOString(),
      version: prev.version + 1,
    },
    updatedBy
  );
  writeJsonFileAtomic(POLICY_STORE_PATH, next);
  return next;
}
