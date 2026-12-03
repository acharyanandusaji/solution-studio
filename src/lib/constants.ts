export const ENV_VAR_TYPES: Record<number, string> = {
  100000000: 'String',
  100000001: 'Number',
  100000002: 'Boolean',
  100000003: 'JSON',
  100000004: 'Data source',
  100000005: 'Secret',
}

export const COMPONENT_TYPES: Record<number, string> = {
  1: 'Table',
  2: 'Column',
  3: 'Relationship',
  4: 'Choice',
  5: 'Table key',
  6: 'Entity relationship',
  7: 'Entity relationship role',
  8: 'Entity relationship relationships',
  9: 'Entity relationship entity',
  10: 'Entity relationship attribute',
  11: 'Entity relationship attribute role',
  12: 'Entity relationship attribute relationships',
  13: 'Entity relationship attribute entity',
  20: 'Security role',
  21: 'Role privilege',
  22: 'Display string',
  23: 'Display string map',
  26: 'View',
  29: 'Workflow / Process',
  31: 'Report',
  32: 'Report entity',
  33: 'Report category',
  34: 'Report visibility',
  35: 'Attachment',
  36: 'Email template',
  37: 'Contract template',
  38: 'KB article template',
  39: 'String map',
  40: 'Mail merge template',
  41: 'Duplicate detection rule',
  42: 'Duplicate detection condition',
  44: 'Chart',
  59: 'Chart',
  60: 'Form',
  61: 'Web resource',
  62: 'Site map',
  63: 'Custom control',
  70: 'Field security profile',
  71: 'Field permission',
  80: 'Model-driven app',
  90: 'Plugin assembly',
  91: 'Plugin type',
  92: 'Plugin step',
  93: 'SDK message processing step',
  95: 'Service endpoint',
  300: 'Custom API',
  371: 'Connector',
  372: 'Connection reference',
  380: 'Environment variable definition',
  381: 'Environment variable value',
  10036: 'Canvas app',
  10039: 'Flow (Cloud flow)',
  10044: 'Custom connector',
  10046: 'AI Builder model',
  10051: 'Power Pages site',
  10310: 'Desktop flow',
}

export const ENV_PROFILES = [
  { id: 'dev', label: 'Development', tone: 'cyan' },
  { id: 'qa', label: 'QA', tone: 'violet' },
  { id: 'uat', label: 'UAT', tone: 'amber' },
  { id: 'prod', label: 'Production', tone: 'rose' },
] as const

/** Dataverse privilege depths, in ascending order. */
export const PRIVILEGE_LEVELS = ['Basic', 'Local', 'Deep', 'Global'] as const

export const PRIVILEGE_LEVEL_LABELS: Record<string, string> = {
  Basic: 'User',
  Local: 'Business unit',
  Deep: 'Parent: Child BU',
  Global: 'Organization',
}

export const SOLUTION_XML = 'solution.xml'
export const CUSTOMIZATIONS_XML = 'customizations.xml'

export const MAX_PREVIEW_BYTES = 256 * 1024

export const TEXT_EXTENSIONS = new Set([
  'xml',
  'json',
  'txt',
  'md',
  'csv',
  'tsv',
  'html',
  'htm',
  'css',
  'js',
  'ts',
  'svg',
  'yml',
  'yaml',
  'ps1',
  'sql',
])

export const VERSION_PART_MAX = 65535
