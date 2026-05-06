import React, { useCallback, useMemo, useState } from 'react';
import { Button, InlineLoading, InlineNotification, Select, SelectItem, TextInput, Tile } from '@carbon/react';
import { useTranslation } from 'react-i18next';
import { showSnackbar, useConfig } from '@openmrs/esm-framework';
import type { RegistrationConfig } from '../../config-schema';
import { usePatientRegistrationContext } from '../patient-registration-context';
import { useResourcesContext } from '../../resources-context';
import { searchComEmrPatients } from './comemr-patient-lookup.resource';
import {
  applyComEmrPatientToFormValues,
  formatComEmrPatientDisplay,
  supportedComEmrSearchTypes,
  type ComEmrPatientLookupResult,
  type ComEmrSearchType,
} from './comemr-patient-lookup.utils';
import styles from './comemr-patient-lookup.scss';

export const ComEmrPatientLookup: React.FC = () => {
  const { t } = useTranslation();
  const { comEmrPatientLookup } = useConfig<RegistrationConfig>();
  const { identifierTypes } = useResourcesContext();
  const { values, setValues, setInitialFormValues, isOffline } = usePatientRegistrationContext();
  const [searchType, setSearchType] = useState<ComEmrSearchType>('name');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Array<ComEmrPatientLookupResult>>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enabled = comEmrPatientLookup?.enabled && !!comEmrPatientLookup?.searchUrl;

  const lookupResults = useMemo(
    () =>
      results.map((result, index) => ({
        key: result.patientUuid ?? result.id ?? `${searchType}-${index}`,
        ...formatComEmrPatientDisplay(result),
        result,
      })),
    [results, searchType],
  );

  const handleSearch = useCallback(async () => {
    if (!query.trim()) {
      return;
    }

    setIsSearching(true);
    setError(null);

    try {
      const searchResults = await searchComEmrPatients(comEmrPatientLookup, searchType, query);
      setResults(searchResults);
      setHasSearched(true);
    } catch (error) {
      setError(error instanceof Error ? error.message : t('comEmrLookupError', 'Unable to search ComEMR right now.'));
      setResults([]);
      setHasSearched(true);
    } finally {
      setIsSearching(false);
    }
  }, [comEmrPatientLookup, query, searchType, t]);

  const handleApplyResult = useCallback(
    (result: ComEmrPatientLookupResult) => {
      const nextValues = applyComEmrPatientToFormValues(values, identifierTypes ?? [], result);

      setValues(nextValues);
      setInitialFormValues?.(nextValues);

      showSnackbar({
        isLowContrast: true,
        kind: 'success',
        title: t('comEmrLookupPrefillTitle', 'Demographics imported'),
        subtitle: t(
          'comEmrLookupPrefillSubtitle',
          'The registration form has been pre-populated with the selected ComEMR patient.',
        ),
      });
    },
    [identifierTypes, setInitialFormValues, setValues, t, values],
  );

  if (!enabled || isOffline) {
    return null;
  }

  return (
    <div className={styles.lookupContainer}>
      <h3 className={styles.heading}>{t('comEmrLookupHeading', 'Search ComEMR before registering')}</h3>
      <span className={styles.helperText}>
        {t(
          'comEmrLookupHelperText',
          'Look up an existing patient in ComEMR by name or identifier and use the match to prefill this registration form.',
        )}
      </span>

      <Tile className={styles.lookupTile}>
        <div className={styles.controls}>
          <div className={styles.control}>
            <Select
              id="comemr-search-type"
              labelText={t('comEmrLookupSearchType', 'Search by')}
              value={searchType}
              onChange={(event) => setSearchType(event.target.value as ComEmrSearchType)}>
              {supportedComEmrSearchTypes.map((type) => (
                <SelectItem key={type.value} text={t(`comEmrLookupType${type.value}`, type.label)} value={type.value} />
              ))}
            </Select>
          </div>

          <div className={styles.control}>
            <TextInput
              id="comemr-search-query"
              labelText={t('comEmrLookupQuery', 'Search value')}
              placeholder={t('comEmrLookupPlaceholder', 'Enter a patient name or identifier')}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  handleSearch();
                }
              }}
            />
          </div>

          <div className={styles.buttonRow}>
            <Button onClick={handleSearch} disabled={!query.trim() || isSearching}>
              {isSearching ? (
                <InlineLoading
                  className={styles.inlineLoading}
                  description={t('searching', 'Searching')}
                  iconDescription={t('searching', 'Searching')}
                />
              ) : (
                t('search', 'Search')
              )}
            </Button>
          </div>
        </div>

        {error && (
          <div className={styles.notification}>
            <InlineNotification
              kind="error"
              lowContrast
              hideCloseButton
              subtitle={error}
              title={t('comEmrLookupErrorTitle', 'Lookup failed')}
            />
          </div>
        )}

        {hasSearched && !error && lookupResults.length === 0 && (
          <div className={styles.notification}>
            <InlineNotification
              kind="info"
              lowContrast
              hideCloseButton
              subtitle={t('comEmrLookupNoResultsSubtitle', 'No matching ComEMR patient was found for this search.')}
              title={t('comEmrLookupNoResultsTitle', 'No matches found')}
            />
          </div>
        )}

        {lookupResults.length > 0 && (
          <div className={styles.results}>
            {lookupResults.map(({ key, title, subtitle, result }) => (
              <div key={key} className={styles.resultRow}>
                <div className={styles.resultText}>
                  <div className={styles.resultTitle}>{title}</div>
                  {subtitle ? <div className={styles.resultSubtitle}>{subtitle}</div> : null}
                </div>
                <Button kind="secondary" onClick={() => handleApplyResult(result)}>
                  {t('comEmrLookupUseMatch', 'Use demographics')}
                </Button>
              </div>
            ))}
          </div>
        )}
      </Tile>
    </div>
  );
};
