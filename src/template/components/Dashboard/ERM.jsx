import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDispatch, useSelector } from 'react-redux';
import { FiFolder, FiX } from 'react-icons/fi';
import ERMPatientPicker from './ERMPatientPicker';
import ERMPatientDocuments from './ERMPatientDocuments';
import { clearSelectedPatient, selectErmSelectedPatient } from '../../store/slices/ermSlice';
import {
  fetchPatientDocuments,
  formatPatientLabel,
} from '../../api/ermPatientRecordsApi';

const DOC_PAGE_SIZE_OPTIONS = [
  { value: 20, label: '20' },
  { value: 60, label: '60' },
  { value: 80, label: '80' },
  { value: 'all', label: 'All' },
];

const ALL_PAGE_SIZE = 10000;

const emptyDocFilterDraft = () => ({
  title: '',
  from: '',
  to: '',
});

const buildDocListFilters = ({ title, from, to }) => {
  const filters = {
    titleSearch: String(title || '').trim(),
    ordering: '-created_at',
  };
  const fromDate = String(from || '').trim();
  const toDate = String(to || '').trim();
  if (fromDate) filters.createdAtGte = `${fromDate}T00:00:00Z`;
  if (toDate) filters.createdAtLte = `${toDate}T23:59:59Z`;
  return filters;
};

const resolveDocPageSize = (value, knownCount = 0) => {
  if (value === 'all') {
    const count = Number(knownCount) || 0;
    return count > 0 ? count : ALL_PAGE_SIZE;
  }
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 20;
};

/** Document Manager — patient folders + document filters on the main view only. */
const EMR = () => {
  const dispatch = useDispatch();
  const selectedPatient = useSelector(selectErmSelectedPatient);
  const [folderModalVisible, setFolderModalVisible] = useState(false);
  const closeButtonRef = useRef(null);

  const [docFilterDraft, setDocFilterDraft] = useState(emptyDocFilterDraft);
  const [appliedDocFilters, setAppliedDocFilters] = useState(null);
  const [searchPageSize, setSearchPageSize] = useState(20);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searchDocs, setSearchDocs] = useState([]);
  const [searchPagination, setSearchPagination] = useState({
    count: 0,
    total_pages: 1,
    current_page: 1,
    next: null,
    previous: null,
  });
  const searchGenRef = useRef(0);
  const searchCountRef = useRef(0);

  const patientLabel = selectedPatient ? formatPatientLabel(selectedPatient) : '';
  const patientPk = selectedPatient?.id ?? selectedPatient?.pk;
  const prevPatientKeyRef = useRef(null);
  const patientKey =
    selectedPatient?.id ?? selectedPatient?.pk ?? selectedPatient?.patient_id ?? null;

  const hasActiveDocSearch = Boolean(appliedDocFilters);

  const runDocSearch = useCallback(
    async (filters, pageOrUrl = 1, pageSizeOverride) => {
      const gen = ++searchGenRef.current;
      setSearchLoading(true);
      setSearchError('');
      try {
        const listFilters = buildDocListFilters(filters);
        const sizeChoice = pageSizeOverride ?? searchPageSize;
        const pageSize = resolveDocPageSize(sizeChoice, searchCountRef.current);
        let page = typeof pageOrUrl === 'number' ? pageOrUrl : 1;
        let pageUrl;

        // Prefer page numbers so our page_size is always applied.
        if (typeof pageOrUrl === 'string' && pageOrUrl.trim()) {
          try {
            const u = new URL(pageOrUrl, window.location.origin);
            const fromUrl = Number(u.searchParams.get('page'));
            if (Number.isFinite(fromUrl) && fromUrl > 0) page = fromUrl;
          } catch {
            pageUrl = pageOrUrl;
          }
        }

        const data = await fetchPatientDocuments(null, {
          page,
          pageSize,
          url: pageUrl,
          ...listFilters,
        });
        if (gen !== searchGenRef.current) return;
        const count = data.count || 0;
        searchCountRef.current = count;
        setSearchDocs(data.results || []);
        setSearchPagination({
          count,
          total_pages: data.total_pages || 1,
          current_page: data.current_page || page || 1,
          next: data.next || null,
          previous: data.previous || null,
        });

        // If "All" was chosen before we knew the total, refetch once with exact count.
        if (
          sizeChoice === 'all' &&
          count > 0 &&
          pageSize < count &&
          (data.results || []).length < count
        ) {
          const full = await fetchPatientDocuments(null, {
            page: 1,
            pageSize: count,
            ...listFilters,
          });
          if (gen !== searchGenRef.current) return;
          searchCountRef.current = full.count || count;
          setSearchDocs(full.results || []);
          setSearchPagination({
            count: full.count || count,
            total_pages: full.total_pages || 1,
            current_page: full.current_page || 1,
            next: full.next || null,
            previous: full.previous || null,
          });
        }
      } catch (e) {
        if (gen !== searchGenRef.current) return;
        setSearchDocs([]);
        setSearchPagination({
          count: 0,
          total_pages: 1,
          current_page: 1,
          next: null,
          previous: null,
        });
        setSearchError(e?.message || 'Could not load documents.');
      } finally {
        if (gen === searchGenRef.current) setSearchLoading(false);
      }
    },
    [searchPageSize]
  );

  const applyDocFilters = useCallback(() => {
    const title = String(docFilterDraft.title || '').trim();
    const from = String(docFilterDraft.from || '').trim();
    const to = String(docFilterDraft.to || '').trim();
    if (!title && !from && !to) {
      setAppliedDocFilters(null);
      setSearchDocs([]);
      setSearchError('');
      return;
    }
    const next = { title, from, to };
    dispatch(clearSelectedPatient());
    prevPatientKeyRef.current = null;
    setFolderModalVisible(false);
    setAppliedDocFilters(next);
    runDocSearch(next, 1);
  }, [docFilterDraft, dispatch, runDocSearch]);

  const handleSearchPageSizeChange = useCallback(
    (value) => {
      const nextSize = value === 'all' ? 'all' : Number(value);
      setSearchPageSize(nextSize);
      if (appliedDocFilters) {
        runDocSearch(appliedDocFilters, 1, nextSize);
      }
    },
    [appliedDocFilters, runDocSearch]
  );

  const clearDocFilters = useCallback(() => {
    searchGenRef.current += 1;
    searchCountRef.current = 0;
    setDocFilterDraft(emptyDocFilterDraft());
    setAppliedDocFilters(null);
    setSearchDocs([]);
    setSearchError('');
    setSearchLoading(false);
    setSearchPagination({
      count: 0,
      total_pages: 1,
      current_page: 1,
      next: null,
      previous: null,
    });
  }, []);

  const closeFolderModal = useCallback(() => {
    setFolderModalVisible(false);
    dispatch(clearSelectedPatient());
  }, [dispatch]);

  useEffect(() => {
    const key = patientKey != null && patientKey !== '' ? String(patientKey) : null;
    if (key && key !== prevPatientKeyRef.current) {
      // Opening a folder exits document search mode.
      searchGenRef.current += 1;
      setAppliedDocFilters(null);
      setSearchDocs([]);
      setSearchError('');
      setSearchLoading(false);
      setFolderModalVisible(true);
    }
    if (!key) {
      setFolderModalVisible(false);
    }
    prevPatientKeyRef.current = key;
  }, [patientKey]);

  useEffect(() => {
    if (!folderModalVisible || !selectedPatient) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeFolderModal();
      }
    };
    document.addEventListener('keydown', onKey);
    const t = window.setTimeout(() => closeButtonRef.current?.focus(), 50);
    return () => {
      document.removeEventListener('keydown', onKey);
      window.clearTimeout(t);
    };
  }, [folderModalVisible, selectedPatient, closeFolderModal]);

  const showFolderModal = Boolean(selectedPatient) && !hasActiveDocSearch && folderModalVisible;

  const folderModal =
    showFolderModal && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-end justify-center p-2 sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="erm-folder-modal-title"
            aria-describedby="erm-folder-modal-desc"
          >
            <button
              type="button"
              className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px] transition-opacity duration-200 ease-out motion-reduce:backdrop-blur-none"
              onClick={closeFolderModal}
              aria-label="Close patient folder"
            />
            <div
              className="relative flex max-h-[min(92vh,900px)] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2.5 sm:px-4">
                <div className="flex min-w-0 items-center gap-2">
                  <FiFolder className="h-4 w-4 shrink-0 text-slate-500" aria-hidden />
                  <h2
                    id="erm-folder-modal-title"
                    className="truncate text-sm font-semibold text-slate-900"
                  >
                    {patientLabel || 'Patient folder'}
                  </h2>
                  <p id="erm-folder-modal-desc" className="sr-only">
                    Manage documents for this patient.
                  </p>
                </div>
                <button
                  ref={closeButtonRef}
                  type="button"
                  onClick={closeFolderModal}
                  className="rounded-md p-1.5 text-slate-500 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  aria-label="Close patient folder"
                >
                  <FiX className="h-4 w-4" aria-hidden />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2.5 sm:px-4 sm:py-3">
                <ERMPatientDocuments patientLabel={patientLabel} patientPk={patientPk} />
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  const filterFieldClass =
    'mt-0.5 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500';

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-3 py-2.5 sm:px-4">
          <h1 className="text-base font-semibold text-slate-900">Document Manager</h1>
          {hasActiveDocSearch ? (
            <button
              type="button"
              onClick={clearDocFilters}
              className="text-xs font-semibold text-indigo-700 hover:underline"
            >
              ← Folders
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-end gap-2 px-3 py-2.5 sm:px-4">
          <label className="min-w-[10rem] flex-1 text-[11px] font-medium text-slate-500">
            Title
            <input
              type="search"
              value={docFilterDraft.title}
              onChange={(e) => setDocFilterDraft((prev) => ({ ...prev, title: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  applyDocFilters();
                }
              }}
              placeholder="Search titles"
              className={filterFieldClass}
            />
          </label>
          <label className="text-[11px] font-medium text-slate-500">
            From
            <input
              type="date"
              value={docFilterDraft.from}
              onChange={(e) => setDocFilterDraft((prev) => ({ ...prev, from: e.target.value }))}
              className={filterFieldClass}
            />
          </label>
          <label className="text-[11px] font-medium text-slate-500">
            To
            <input
              type="date"
              value={docFilterDraft.to}
              onChange={(e) => setDocFilterDraft((prev) => ({ ...prev, to: e.target.value }))}
              className={filterFieldClass}
            />
          </label>
          <label className="text-[11px] font-medium text-slate-500">
            Size
            <select
              value={searchPageSize}
              onChange={(e) => {
                const raw = e.target.value;
                handleSearchPageSizeChange(raw === 'all' ? 'all' : Number(raw));
              }}
              disabled={searchLoading}
              className={`${filterFieldClass} min-w-[4.5rem] font-semibold text-slate-700 disabled:opacity-60`}
            >
              {DOC_PAGE_SIZE_OPTIONS.map((opt) => (
                <option key={String(opt.value)} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={applyDocFilters}
            disabled={searchLoading}
            className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {searchLoading ? '…' : 'Apply'}
          </button>
          {hasActiveDocSearch ? (
            <button
              type="button"
              onClick={clearDocFilters}
              className="rounded-md px-2 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Clear
            </button>
          ) : null}
        </div>
      </div>

      {hasActiveDocSearch ? (
        <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 shadow-sm sm:px-4">
          <ERMPatientDocuments
            key={`search-${appliedDocFilters.title}|${appliedDocFilters.from}|${appliedDocFilters.to}|${searchPageSize}`}
            hideListFilters
            externalDocuments={searchDocs}
            externalPagination={searchPagination}
            externalLoading={searchLoading}
            externalError={searchError}
            onExternalPage={(pageOrUrl) => runDocSearch(appliedDocFilters, pageOrUrl)}
          />
        </div>
      ) : (
        <ERMPatientPicker />
      )}

      {folderModal}
    </div>
  );
};

export default EMR;
