export const WIRE_PROTOCOL = 'public-draft-v1';
const uncertaintyBranch = (kind: 'missing' | 'ambiguous') => ({
  type: 'object',
  additionalProperties: false,
  required: ['field', 'kind', 'sourceExcerpt'],
  properties: {
    field: { type: 'string', enum: ['entrance', 'parking', 'access', 'other'] },
    kind: { type: 'string', enum: [kind] },
    sourceExcerpt: kind === 'missing' ? { type: 'null' } : { type: 'string', minLength: 1 },
  },
});
export const RESPONSE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['facts', 'uncertainty'],
  properties: {
    facts: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['field', 'sourceExcerpt'],
        properties: {
          field: { type: 'string', enum: ['entrance', 'parking', 'access', 'other'] },
          sourceExcerpt: { type: 'string' },
        },
      },
    },
    uncertainty: {
      type: 'array',
      // Match the validator's existing kind/evidence contract during decoding.
      items: { anyOf: [uncertaintyBranch('missing'), uncertaintyBranch('ambiguous')] },
    },
  },
};
