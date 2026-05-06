import { parseDate } from '@openmrs/esm-framework';
import type { FormValues, PatientIdentifierType, PatientIdentifierValue } from '../patient-registration.types';

export type ComEmrSearchType = 'name' | 'nationalId' | 'birthCertificate' | 'driversLicence' | 'votersCard';

export interface ComEmrPatientLookupResult {
  id?: string;
  patientUuid?: string;
  patientId?: string;
  name?: string;
  givenName?: string;
  middleName?: string;
  familyName?: string;
  gender?: string;
  birthdate?: string;
  birthDate?: string;
  dateOfBirth?: string;
  dob?: string;
  telephoneNumber?: string;
  phoneNumber?: string;
  phone?: string;
  telecom?: string;
  address?: Record<string, unknown>;
  identifiers?: Record<string, unknown>;
  nationalId?: string;
  birthCertificate?: string;
  driversLicence?: string;
  votersCard?: string;
  [key: string]: unknown;
}

export const supportedComEmrSearchTypes: Array<{ label: string; value: ComEmrSearchType }> = [
  { label: 'Name', value: 'name' },
  { label: 'National ID', value: 'nationalId' },
  { label: 'Birth Certificate', value: 'birthCertificate' },
  { label: "Driver's Licence", value: 'driversLicence' },
  { label: "Voter's Card", value: 'votersCard' },
];

const identifierAliases: Record<Exclude<ComEmrSearchType, 'name'>, Array<string>> = {
  nationalId: ['nationalid', 'nationalidentification', 'nationalidentificationnumber', 'idnumber'],
  birthCertificate: ['birthcertificate', 'birthcertificatenumber'],
  driversLicence: ['driverslicence', 'driverslicense', 'driverslicencenumber', 'driverslicensenumber'],
  votersCard: ['voterscard', 'votercard', 'votercardnumber', 'votersregistrationnumber'],
};

const addressFieldAliases: Record<string, Array<string>> = {
  address1: ['address1', 'line1', 'street', 'streetaddress'],
  address2: ['address2', 'line2'],
  cityVillage: ['cityvillage', 'city', 'village', 'town'],
  stateProvince: ['stateprovince', 'state', 'province', 'region'],
  countyDistrict: ['countydistrict', 'district', 'county'],
  postalCode: ['postalcode', 'zipcode', 'zip'],
  country: ['country'],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeKey(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function getStringValue(value: unknown): string | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed ? trimmed : undefined;
  }

  if (typeof value === 'number') {
    return `${value}`;
  }

  return undefined;
}

function getFirstDefinedString(record: Record<string, unknown>, keys: Array<string>) {
  for (const key of keys) {
    const value = getStringValue(record[key]);
    if (value) {
      return value;
    }
  }
}

function normalizeGender(gender?: string) {
  const normalizedGender = normalizeKey(gender ?? '');

  switch (normalizedGender) {
    case 'm':
    case 'male':
      return 'male';
    case 'f':
    case 'female':
      return 'female';
    case 'other':
      return 'other';
    case 'unknown':
    case 'u':
      return 'unknown';
    default:
      return undefined;
  }
}

function getBirthdate(result: ComEmrPatientLookupResult) {
  const birthdate = result.birthdate ?? result.birthDate ?? result.dateOfBirth ?? result.dob;
  return birthdate ? parseDate(birthdate) : undefined;
}

function getStructuredName(result: ComEmrPatientLookupResult) {
  if (result.givenName || result.middleName || result.familyName) {
    return {
      givenName: getStringValue(result.givenName),
      middleName: getStringValue(result.middleName),
      familyName: getStringValue(result.familyName),
    };
  }

  const fullName = getStringValue(result.name);
  if (!fullName) {
    return {};
  }

  const parts = fullName.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return { givenName: parts[0] };
  }

  if (parts.length === 2) {
    return { givenName: parts[0], familyName: parts[1] };
  }

  return {
    givenName: parts[0],
    middleName: parts.slice(1, -1).join(' '),
    familyName: parts[parts.length - 1],
  };
}

function buildIdentifierValue(
  identifierType: PatientIdentifierType,
  identifierValue: string,
): PatientIdentifierValue | undefined {
  const selectedSource = identifierType.identifierSources?.[0] ?? null;
  const autoGeneration = selectedSource?.autoGenerationOption?.automaticGenerationEnabled ?? false;
  const manualEntryEnabled = selectedSource?.autoGenerationOption?.manualEntryEnabled ?? false;

  if (autoGeneration && !manualEntryEnabled) {
    return undefined;
  }

  return {
    identifierTypeUuid: identifierType.uuid,
    identifierName: identifierType.name,
    preferred: identifierType.isPrimary,
    initialValue: identifierValue,
    required: identifierType.isPrimary || identifierType.required,
    selectedSource,
    autoGeneration,
    identifierValue,
  };
}

function getLookupIdentifiers(result: ComEmrPatientLookupResult) {
  const identifiers: Record<string, string> = {};
  const identifierRecord = isRecord(result.identifiers) ? result.identifiers : {};

  for (const [searchType, aliases] of Object.entries(identifierAliases)) {
    const directValue = getStringValue(result[searchType]);
    if (directValue) {
      identifiers[searchType] = directValue;
      continue;
    }

    const entry = Object.entries(identifierRecord).find(([key]) => aliases.includes(normalizeKey(key)));
    const identifierValue = entry ? getStringValue(entry[1]) : undefined;

    if (identifierValue) {
      identifiers[searchType] = identifierValue;
    }
  }

  return identifiers;
}

function getIdentifierTypeForLookup(
  identifierTypes: Array<PatientIdentifierType>,
  lookupType: keyof typeof identifierAliases,
) {
  const aliases = identifierAliases[lookupType];
  return identifierTypes.find((identifierType) => aliases.includes(normalizeKey(identifierType.name)));
}

function getAddressValues(result: ComEmrPatientLookupResult) {
  const source = isRecord(result.address) ? result.address : result;
  const nextAddressValues: FormValues['address'] = {};

  if (Array.isArray(source.line)) {
    nextAddressValues.address1 = getStringValue(source.line[0]) ?? '';
    nextAddressValues.address2 = getStringValue(source.line[1]) ?? '';
  }

  Object.entries(addressFieldAliases).forEach(([targetField, aliases]) => {
    const match = Object.entries(source).find(([key]) => aliases.includes(normalizeKey(key)));
    const value = match ? getStringValue(match[1]) : undefined;

    if (value) {
      nextAddressValues[targetField] = value;
    }
  });

  return nextAddressValues;
}

export function normalizeComEmrLookupResults(payload: unknown): Array<ComEmrPatientLookupResult> {
  const results = Array.isArray(payload)
    ? payload
    : isRecord(payload) && Array.isArray(payload.results)
      ? payload.results
      : isRecord(payload) && Array.isArray(payload.data)
        ? payload.data
        : isRecord(payload) && isRecord(payload.data) && Array.isArray(payload.data.results)
          ? payload.data.results
          : isRecord(payload) && isRecord(payload.entity) && Array.isArray(payload.entity.patientList)
            ? payload.entity.patientList
            : [];

  return results.filter(isRecord) as Array<ComEmrPatientLookupResult>;
}

export function formatComEmrPatientDisplay(patient: ComEmrPatientLookupResult) {
  const structuredName = getStructuredName(patient);
  const name = [structuredName.givenName, structuredName.middleName, structuredName.familyName]
    .filter(Boolean)
    .join(' ')
    .trim();
  const birthdate = patient.birthdate ?? patient.birthDate ?? patient.dateOfBirth ?? patient.dob;
  const identifierValues = [...Object.values(getLookupIdentifiers(patient)), getStringValue(patient.patientId)].filter(
    Boolean,
  );
  const details = [
    birthdate ? `DOB: ${birthdate}` : '',
    identifierValues[0] ? `ID: ${identifierValues[0]}` : '',
  ].filter(Boolean);

  return {
    title:
      name ||
      getStringValue(patient.name) ||
      getStringValue(patient.patientId) ||
      patient.patientUuid ||
      patient.id ||
      'ComEMR patient',
    subtitle: details.join(' | '),
  };
}

export function applyComEmrPatientToFormValues(
  currentValues: FormValues,
  identifierTypes: Array<PatientIdentifierType>,
  patient: ComEmrPatientLookupResult,
): FormValues {
  const nextValues: FormValues = {
    ...currentValues,
    address: {
      ...currentValues.address,
      ...getAddressValues(patient),
    },
    identifiers: {
      ...currentValues.identifiers,
    },
  };

  const structuredName = getStructuredName(patient);
  const givenName = structuredName.givenName;
  const middleName = structuredName.middleName;
  const familyName = structuredName.familyName;
  const telephoneNumber = getFirstDefinedString(patient, ['telephoneNumber', 'phoneNumber', 'phone', 'telecom']);
  const gender = normalizeGender(patient.gender);
  const birthdate = getBirthdate(patient);

  if (givenName) {
    nextValues.givenName = givenName;
  }

  if (middleName) {
    nextValues.middleName = middleName;
  }

  if (familyName) {
    nextValues.familyName = familyName;
  }

  if (telephoneNumber) {
    nextValues.telephoneNumber = telephoneNumber;
  }

  if (gender) {
    nextValues.gender = gender;
  }

  if (birthdate) {
    nextValues.birthdate = birthdate;
    nextValues.birthdateEstimated = false;
    nextValues.yearsEstimated = 0;
    nextValues.monthsEstimated = 0;
  }

  const lookupIdentifiers = getLookupIdentifiers(patient);
  (Object.keys(identifierAliases) as Array<keyof typeof identifierAliases>).forEach((lookupType) => {
    const identifierValue = lookupIdentifiers[lookupType];
    if (!identifierValue) {
      return;
    }

    const identifierType = getIdentifierTypeForLookup(identifierTypes, lookupType);
    if (!identifierType) {
      return;
    }

    const identifier = buildIdentifierValue(identifierType, identifierValue);
    if (!identifier) {
      return;
    }

    nextValues.identifiers[identifierType.fieldName] = {
      ...nextValues.identifiers[identifierType.fieldName],
      ...identifier,
    };
  });

  return nextValues;
}
