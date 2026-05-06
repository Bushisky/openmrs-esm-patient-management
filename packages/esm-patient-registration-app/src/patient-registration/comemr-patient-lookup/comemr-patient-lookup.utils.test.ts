import type { FormValues, PatientIdentifierType } from '../patient-registration.types';
import {
  applyComEmrPatientToFormValues,
  normalizeComEmrLookupResults,
  type ComEmrPatientLookupResult,
} from './comemr-patient-lookup.utils';

describe('ComEMR patient lookup utils', () => {
  const baseFormValues: FormValues = {
    additionalFamilyName: '',
    additionalGivenName: '',
    additionalMiddleName: '',
    addNameInLocalLanguage: false,
    address: {},
    attributes: {},
    birthdate: '',
    birthdateEstimated: false,
    deathCause: '',
    deathDate: '',
    deathTime: '',
    deathTimeFormat: 'AM',
    familyName: '',
    gender: '',
    givenName: '',
    identifiers: {},
    isDead: false,
    middleName: '',
    monthsEstimated: 0,
    nonCodedCauseOfDeath: '',
    obs: {},
    patientUuid: 'generated-uuid',
    relationships: [],
    telephoneNumber: '',
    yearsEstimated: 0,
  };

  const identifierTypes = [
    {
      uuid: 'national-id-uuid',
      name: 'National ID',
      fieldName: 'nationalId',
      required: false,
      format: '',
      isPrimary: false,
      identifierSources: [],
      uniquenessBehavior: 'UNIQUE',
    },
    {
      uuid: 'birth-certificate-uuid',
      name: 'Birth Certificate',
      fieldName: 'birthCertificate',
      required: false,
      format: '',
      isPrimary: false,
      identifierSources: [],
      uniquenessBehavior: 'UNIQUE',
    },
  ] as Array<PatientIdentifierType>;

  it('normalizes lookup results from nested results payloads', () => {
    const payload = {
      data: {
        results: [{ givenName: 'Asha' }],
      },
    };

    expect(normalizeComEmrLookupResults(payload)).toEqual([{ givenName: 'Asha' }]);
  });

  it('normalizes lookup results from ComEMR patientList payloads', () => {
    const payload = {
      entity: {
        patientList: [{ name: 'Jacob Test', patientId: '11200804800042' }],
      },
    };

    expect(normalizeComEmrLookupResults(payload)).toEqual([{ name: 'Jacob Test', patientId: '11200804800042' }]);
  });

  it('maps a ComEMR patient into registration form values', () => {
    const patient: ComEmrPatientLookupResult = {
      givenName: 'Asha',
      middleName: 'N.',
      familyName: 'Mwangi',
      gender: 'F',
      birthDate: '1998-06-12',
      phone: '0700000000',
      nationalId: '12345678',
      identifiers: {
        'Birth Certificate': 'BC-0099',
      },
      address: {
        city: 'Nairobi',
        country: 'Kenya',
      },
    };

    const nextValues = applyComEmrPatientToFormValues(baseFormValues, identifierTypes, patient);

    expect(nextValues.givenName).toBe('Asha');
    expect(nextValues.middleName).toBe('N.');
    expect(nextValues.familyName).toBe('Mwangi');
    expect(nextValues.gender).toBe('female');
    expect(nextValues.telephoneNumber).toBe('0700000000');
    expect(nextValues.birthdate).toBeInstanceOf(Date);
    expect(nextValues.address.cityVillage).toBe('Nairobi');
    expect(nextValues.address.country).toBe('Kenya');
    expect(nextValues.identifiers.nationalId.identifierValue).toBe('12345678');
    expect(nextValues.identifiers.birthCertificate.identifierValue).toBe('BC-0099');
  });

  it('maps a ComEMR patientList result into registration form values', () => {
    const patient: ComEmrPatientLookupResult = {
      name: 'Jacob Test',
      gender: 'MALE',
      birthDate: '1982-04-27T00:00:00+00:00',
      phoneNumber: '76524535',
      patientId: '11200804800042',
    };

    const nextValues = applyComEmrPatientToFormValues(baseFormValues, identifierTypes, patient);

    expect(nextValues.givenName).toBe('Jacob');
    expect(nextValues.familyName).toBe('Test');
    expect(nextValues.gender).toBe('male');
    expect(nextValues.telephoneNumber).toBe('76524535');
    expect(nextValues.birthdate).toBeInstanceOf(Date);
  });
});
