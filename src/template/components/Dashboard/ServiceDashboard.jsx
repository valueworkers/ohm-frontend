import React, { useState, useEffect, useMemo, useRef, useCallback, useId } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  FiPlus,
  FiX,
  FiMapPin,
  FiPhone,
  FiBriefcase,
  FiGlobe,
  FiEdit2,
  FiTrash2,
  FiLoader,
  FiChevronLeft,
  FiChevronRight,
  FiImage,
  FiColumns,
  FiDownload,
  FiMove,
} from 'react-icons/fi';
import * as XLSX from 'xlsx';
import AlertModal from '../AlertModal';
import { compressFileForUpload } from '../../utils/compressUploadFiles';

const SERVICE_TYPE_OPTIONS = ['OPD', 'IN_HOUSE', 'CLIENT_SIDE'];

const ITEMS_PER_PAGE = 10; // Matches API page size

const SERVICE_TABLE_COLUMNS = [
  { id: 'photo', label: 'Photo', exportable: false },
  { id: 'name', label: 'Name', exportable: true },
  { id: 'locality_type', label: 'Locality type', exportable: true },
  { id: 'venues', label: 'Venues', exportable: true },
  { id: 'location', label: 'Location', exportable: true },
  { id: 'contact', label: 'Contact', exportable: true },
  { id: 'website', label: 'Website', exportable: true },
  { id: 'tags', label: 'Tags', exportable: true },
  { id: 'active', label: 'Active', exportable: true },
  { id: 'actions', label: 'Actions', exportable: false },
];

const DEFAULT_COLUMN_ORDER = SERVICE_TABLE_COLUMNS.map((col) => col.id);

const reorderColumns = (order, sourceId, targetId) => {
  if (!sourceId || !targetId || sourceId === targetId) return order;
  const sourceIndex = order.indexOf(sourceId);
  const targetIndex = order.indexOf(targetId);
  if (sourceIndex < 0 || targetIndex < 0) return order;
  const next = [...order];
  const [moved] = next.splice(sourceIndex, 1);
  next.splice(targetIndex, 0, moved);
  return next;
};

const parseServiceIsActive = (value) => {
  if (value === true || value === 'true' || value === 1 || value === '1') return true;
  if (value === false || value === 'false' || value === 0 || value === '0') return false;
  return Boolean(value);
};

const localityTypeKey = (sp) =>
  String(sp?.locality_type || sp?.service_type || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '_');

const formatLocalityType = (sp) => {
  const key = localityTypeKey(sp);
  if (!key) return '—';
  if (key === 'OPD') return 'OPD';
  if (key === 'IN_HOUSE' || key === 'INHOUSE') return 'IN HOUSE';
  if (key === 'CLIENT_SIDE' || key === 'CLIENTSIDE') return 'CLIENT SIDE';
  return key.replace(/_/g, ' ');
};

const isInHouseService = (sp) => {
  const key = localityTypeKey(sp);
  return key === 'IN_HOUSE' || key === 'INHOUSE';
};

const serviceVenueLabels = (sp, locations = []) => {
  if (!isInHouseService(sp)) return [];

  const venueById = new Map(
    (Array.isArray(locations) ? locations : []).map((loc) => [
      String(loc.id),
      loc.name || loc.location?.locality || `Venue #${loc.id}`,
    ])
  );

  const raw =
    (Array.isArray(sp?.venue) && sp.venue) ||
    (Array.isArray(sp?.venues) && sp.venues) ||
    (sp?.venue != null ? [sp.venue] : []) ||
    (sp?.location != null && typeof sp.location !== 'object' ? [sp.location] : []);

  const labels = [];
  raw.forEach((item) => {
    if (item == null || item === '') return;
    if (typeof item === 'object') {
      const name =
        item.name ||
        item.venue_name ||
        item.location?.locality ||
        (item.id != null ? venueById.get(String(item.id)) : null) ||
        (item.id != null ? `Venue #${item.id}` : null);
      if (name && !labels.includes(name)) labels.push(name);
      return;
    }
    const id = String(item);
    const name = venueById.get(id) || `Venue #${id}`;
    if (!labels.includes(name)) labels.push(name);
  });
  return labels;
};

const serviceLocation = (sp) => {
  const place = String(sp?.place || '').trim();
  if (place) return place;
  const parts = [sp?.address, sp?.city].filter(Boolean).map((s) => String(s).trim());
  return parts.length ? parts.join(', ') : '—';
};

const serviceTags = (sp) => {
  if (Array.isArray(sp?.tags) && sp.tags.length > 0) return sp.tags;
  if (Array.isArray(sp?.services) && sp.services.length > 0) return sp.services;
  return [];
};

/** Collect photo URLs from `photos[]` and optional `logo`. */
const servicePhotoUrls = (sp) => {
  const urls = [];
  const photos = Array.isArray(sp?.photos) ? sp.photos : [];
  photos.forEach((p) => {
    const url =
      typeof p === 'string'
        ? p.trim()
        : String(p?.image || p?.url || '').trim();
    if (url && !urls.includes(url)) urls.push(url);
  });
  const logo = sp?.logo;
  if (typeof logo === 'string' && logo.trim() && !urls.includes(logo.trim())) {
    urls.unshift(logo.trim());
  } else if (logo && typeof logo === 'object') {
    const logoUrl = String(logo.image || logo.url || '').trim();
    if (logoUrl && !urls.includes(logoUrl)) urls.unshift(logoUrl);
  }
  return urls;
};

const ServicePhotoCarousel = ({ urls, name, onOpen }) => {
  const [index, setIndex] = useState(0);
  const [imgError, setImgError] = useState(false);
  const count = urls.length;
  const current = count ? urls[Math.min(index, count - 1)] : null;

  useEffect(() => {
    setIndex(0);
    setImgError(false);
  }, [urls]);

  if (!count) {
    return (
      <div
        className="inline-flex h-20 w-20 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-400"
        aria-label={`${name}: no photos`}
      >
        <FiImage className="h-6 w-6" aria-hidden />
      </div>
    );
  }

  const go = (dir, e) => {
    e.stopPropagation();
    setImgError(false);
    setIndex((i) => (i + dir + count) % count);
  };

  return (
    <div className="relative w-20 shrink-0">
      <button
        type="button"
        onClick={() => onOpen?.(Math.min(index, count - 1))}
        className="group relative block h-20 w-20 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        aria-label={`View photos for ${name}`}
      >
        {!imgError ? (
          <img
            src={current}
            alt={`${name} photo ${Math.min(index, count - 1) + 1} of ${count}`}
            className="h-full w-full object-cover transition-opacity duration-150 group-hover:opacity-90"
            loading="lazy"
            onError={() => setImgError(true)}
          />
        ) : (
          <span className="inline-flex h-full w-full items-center justify-center text-slate-400">
            <FiImage className="h-5 w-5" aria-hidden />
          </span>
        )}
        {count > 1 ? (
          <span className="absolute bottom-0.5 right-0.5 rounded bg-slate-900/70 px-1 py-px text-[9px] font-semibold text-white">
            {Math.min(index, count - 1) + 1}/{count}
          </span>
        ) : null}
      </button>
      {count > 1 ? (
        <>
          <button
            type="button"
            onClick={(e) => go(-1, e)}
            className="absolute -left-1 top-1/2 z-10 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            aria-label="Previous photo"
          >
            <FiChevronLeft className="h-3 w-3" aria-hidden />
          </button>
          <button
            type="button"
            onClick={(e) => go(1, e)}
            className="absolute -right-1 top-1/2 z-10 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            aria-label="Next photo"
          >
            <FiChevronRight className="h-3 w-3" aria-hidden />
          </button>
        </>
      ) : null}
    </div>
  );
};

const ServicePhotoLightbox = ({ urls, name, startIndex = 0, onClose }) => {
  const titleId = useId();
  const closeRef = useRef(null);
  const [index, setIndex] = useState(startIndex);
  const count = urls.length;

  useEffect(() => {
    setIndex(Math.min(Math.max(0, startIndex), Math.max(count - 1, 0)));
  }, [startIndex, count]);

  useEffect(() => {
    closeRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      } else if (e.key === 'ArrowLeft' && count > 1) {
        e.preventDefault();
        setIndex((i) => (i - 1 + count) % count);
      } else if (e.key === 'ArrowRight' && count > 1) {
        e.preventDefault();
        setIndex((i) => (i + 1) % count);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose, count]);

  if (!count || typeof document === 'undefined') return null;

  const current = urls[index];

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <button
        type="button"
        className="absolute inset-0 bg-black/60 transition-opacity duration-200"
        aria-label="Close photo viewer"
        onClick={onClose}
      />
      <div className="relative z-10 flex max-h-[min(90dvh,900px)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md motion-safe:animate-[fadeScaleIn_0.22s_ease-out]">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div className="min-w-0">
            <h2 id={titleId} className="truncate text-sm font-semibold text-slate-900">
              {name}
            </h2>
            <p className="text-xs text-slate-500">
              Photo {index + 1} of {count}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 sm:h-9 sm:w-9"
            aria-label="Close"
          >
            <FiX className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <div className="relative flex min-h-0 flex-1 items-center justify-center bg-slate-950 px-12 py-6 sm:px-16">
          {count > 1 ? (
            <button
              type="button"
              onClick={() => setIndex((i) => (i - 1 + count) % count)}
              className="absolute left-2 top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-slate-600 bg-slate-900/80 text-white hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 sm:left-3"
              aria-label="Previous photo"
            >
              <FiChevronLeft className="h-5 w-5" aria-hidden />
            </button>
          ) : null}
          <img
            src={current}
            alt={`${name} photo ${index + 1} of ${count}`}
            className="max-h-[min(70dvh,720px)] max-w-full object-contain"
          />
          {count > 1 ? (
            <button
              type="button"
              onClick={() => setIndex((i) => (i + 1) % count)}
              className="absolute right-2 top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-slate-600 bg-slate-900/80 text-white hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 sm:right-3"
              aria-label="Next photo"
            >
              <FiChevronRight className="h-5 w-5" aria-hidden />
            </button>
          ) : null}
        </div>
      </div>
    </div>,
    document.body
  );
};

const ServiceDashboard = () => {
  const navigate = useNavigate();
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [adminServices, setAdminServices] = useState([]);
  const [isLoadingServices, setIsLoadingServices] = useState(false);
  const [servicesError, setServicesError] = useState('');
  const [isLoadingServiceDetails, setIsLoadingServiceDetails] = useState(false);
  const [isAddingService, setIsAddingService] = useState(false);
  const [isUpdatingService, setIsUpdatingService] = useState(false);
  const [isDeletingService, setIsDeletingService] = useState(false);
  const [togglingActiveId, setTogglingActiveId] = useState(null);
  const [isLoadingAPI, setIsLoadingAPI] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [isCompressingPhotos, setIsCompressingPhotos] = useState(false);
  const [isCompressingLogo, setIsCompressingLogo] = useState(false);
  const [photoLightbox, setPhotoLightbox] = useState(null);
  const [columnOrder, setColumnOrder] = useState(DEFAULT_COLUMN_ORDER);
  const [columnVisibility, setColumnVisibility] = useState(() =>
    Object.fromEntries(SERVICE_TABLE_COLUMNS.map((col) => [col.id, true]))
  );
  const [dragColId, setDragColId] = useState(null);
  const [showColumnChooser, setShowColumnChooser] = useState(false);
  const columnChooserRef = useRef(null);
  const [formData, setFormData] = useState({
    name: '',
    contact: '',
    email: '',
    address: '',
    city: '',
    services: '',
    service_type: '',
    venue: [],
    is_active: true,
    photos: [],
    logo: null,
    website: '',
    description: '',
    quick_info: {
      starting_price_from: '',
      response_time: '',
      advance_booking: '',
      cancellation: ''
    }
  });

  const [locations, setLocations] = useState([]);
  const [isLoadingLocations, setIsLoadingLocations] = useState(false);
  const [servicesPagination, setServicesPagination] = useState({
    next: null,
    previous: null,
    count: 0,
    total_pages: 1,
    current_page: 1,
  });
  const [alertState, setAlertState] = useState({ open: false, type: 'info', message: '' });
  const showAlert = useCallback((message, type = 'info') => {
    setAlertState({ open: true, type, message: String(message) });
  }, []);
  const closeAlert = useCallback(() => setAlertState(prev => ({ ...prev, open: false })), []);

  // Use ref and AbortController to prevent double API calls (React StrictMode in development)
  const abortControllerRef = useRef(null);
  const isFetchingRef = useRef(false);

  // Load admin services from API
  useEffect(() => {
    // Cancel any existing request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    // Prevent double fetch - if already fetching, return
    if (isFetchingRef.current) {
      return;
    }
    isFetchingRef.current = true;

    // Create AbortController to cancel request if component unmounts or remounts
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;

    // Call loadServices with abort signal
    const loadServicesWithSignal = async () => {
      const accessToken = localStorage.getItem('access_token');
      if (!accessToken) {
        setServicesError('Authorization token missing. Please log in again.');
        return;
      }

      if (signal.aborted) return;

      setIsLoadingServices(true);
      setIsLoadingAPI(true);
      setLoadingMessage('Loading services...');
      setServicesError('');

      try {
        const url = `${import.meta.env.VITE_BASEURL_CARE}/api/catalog/services/?page_size=${ITEMS_PER_PAGE}`;
        if (signal.aborted) return;
        const response = await axios.get(url, {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: signal
        });
        if (signal.aborted) return;
        const data = response.data;
        const list = Array.isArray(data) ? data : (data?.results || data?.data || []);
        setAdminServices(list);
        setServicesPagination({
          next: data?.next || null,
          previous: data?.previous || null,
          count: data?.count ?? list.length,
          total_pages: data?.total_pages ?? 1,
          current_page: data?.current_page ?? 1,
        });
        isFetchingRef.current = false;
      } catch (error) {
        // Don't log or handle errors if request was aborted
        if (axios.isCancel(error) || signal.aborted) {
          return;
        }
        const errorMessage = error.response?.data?.message || 
                            error.response?.data?.detail || 
                            error.message || 
                            'Failed to fetch services.';
        setServicesError(errorMessage);
        setAdminServices([]);
        isFetchingRef.current = false;
      } finally {
        if (!signal.aborted) {
          setIsLoadingServices(false);
          setIsLoadingAPI(false);
          setLoadingMessage('');
        }
      }
    };

    loadServicesWithSignal();

    // Cleanup function
    return () => {
      isFetchingRef.current = false;
      // Abort any pending requests
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  const loadServices = async (pageUrl = null) => {
    const accessToken = localStorage.getItem('access_token');
    if (!accessToken) {
      setServicesError('Authorization token missing. Please log in again.');
      return;
    }

    setIsLoadingServices(true);
    setIsLoadingAPI(true);
    setLoadingMessage(pageUrl ? 'Loading page...' : 'Loading services...');
    setServicesError('');

    const url = pageUrl || `${import.meta.env.VITE_BASEURL_CARE}/api/catalog/services/?page_size=${ITEMS_PER_PAGE}`;
    try {
      const response = await axios.get(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = response.data;
      const list = Array.isArray(data) ? data : (data?.results || data?.data || []);
      setAdminServices(list);
      setServicesPagination({
        next: data?.next || null,
        previous: data?.previous || null,
        count: data?.count ?? list.length,
        total_pages: data?.total_pages ?? 1,
        current_page: data?.current_page ?? 1,
      });
    } catch (error) {
      const errorMessage = error.response?.data?.message || 
                          error.response?.data?.detail || 
                          error.message || 
                          'Failed to fetch services.';
      setServicesError(errorMessage);
      setAdminServices([]);
    } finally {
      setIsLoadingServices(false);
      setIsLoadingAPI(false);
      setLoadingMessage('');
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      contact: '',
      email: '',
      address: '',
      city: '',
      services: '',
      service_type: '',
      venue: [],
      is_active: true,
      photos: [],
      logo: null,
      website: '',
      description: '',
      quick_info: {
        starting_price_from: '',
        response_time: '',
        advance_booking: '',
        cancellation: ''
      }
    });
  };

  // Load locations (venues) from booking API for dropdown
  useEffect(() => {
    const loadLocations = async () => {
      const accessToken = localStorage.getItem('access_token');
      if (!accessToken) return;
      setIsLoadingLocations(true);
      try {
        const allResults = [];
        let url = `${import.meta.env.VITE_BASEURL_CARE}/api/catalog/venues/`;
        while (url) {
          const response = await axios.get(url, {
            headers: { Authorization: `Bearer ${accessToken}` },
          });
          const data = response.data;
          const list = data.results || [];
          allResults.push(...list);
          url = data.next || null;
        }
        setLocations(allResults);
      } catch (err) {
        console.error('Failed to fetch locations:', err);
        setLocations([]);
      } finally {
        setIsLoadingLocations(false);
      }
    };
    loadLocations();
  }, []);

  // Compress images when added; compressed files are sent on save
  const handlePhotoChange = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    e.target.value = '';

    setIsCompressingPhotos(true);
    try {
      const compressedFiles = [];
      for (const raw of files) {
        try {
          const result = await compressFileForUpload(raw, { maxDimension: 1920 });
          compressedFiles.push(result?.file || raw);
        } catch {
          compressedFiles.push(raw);
        }
      }
      if (compressedFiles.length) {
        setFormData((prev) => ({
          ...prev,
          photos: [...prev.photos, ...compressedFiles],
        }));
      }
    } finally {
      setIsCompressingPhotos(false);
    }
  };

  const handleRemovePhoto = (index) => {
    setFormData((prev) => ({
      ...prev,
      photos: prev.photos.filter((_, i) => i !== index),
    }));
  };

  const handleLogoChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) {
      setFormData((prev) => ({ ...prev, logo: null }));
      return;
    }

    setIsCompressingLogo(true);
    try {
      const result = await compressFileForUpload(file, { maxDimension: 1920 });
      setFormData((prev) => ({ ...prev, logo: result?.file || file }));
    } catch {
      setFormData((prev) => ({ ...prev, logo: file }));
    } finally {
      setIsCompressingLogo(false);
    }
  };

  // Get preview URLs for photos (either File objects or string URLs)
  const getPhotoPreviews = useMemo(() => {
    return formData.photos.map(photo => {
      if (photo instanceof File) {
        return URL.createObjectURL(photo);
      }
      if (typeof photo === 'string') {
        return photo;
      }
      return null;
    }).filter(Boolean);
  }, [formData.photos]);

  // Get preview URL for logo (either File object or string URL)
  const getLogoPreview = useMemo(() => {
    if (!formData.logo) return null;
    if (formData.logo instanceof File) {
      return URL.createObjectURL(formData.logo);
    }
    if (typeof formData.logo === 'string') {
      return formData.logo;
    }
    return null;
  }, [formData.logo]);

  // Cleanup object URLs when they change
  useEffect(() => {
    return () => {
      // Revoke URLs created for File objects in getPhotoPreviews
      formData.photos.forEach(photo => {
        if (photo instanceof File) {
          // Note: URLs are created in getPhotoPreviews useMemo, but we need to revoke them
          // Since useMemo creates new URLs on each change, we revoke old ones here
        }
      });
      if (getLogoPreview && formData.logo instanceof File) {
        URL.revokeObjectURL(getLogoPreview);
      }
    };
  }, [formData.photos, getLogoPreview, formData.logo]);

  const handleAddService = async () => {
    const missingFields = [];
    if (!formData.name || !formData.name.trim()) missingFields.push('Service Name');
    if (!formData.contact || !formData.contact.trim()) missingFields.push('Contact Number');
    if (!formData.address || !formData.address.trim()) missingFields.push('Address');
    if (!formData.city || !formData.city.trim()) missingFields.push('City');
    if (!formData.services || !formData.services.trim()) missingFields.push('Services/Tags');

    if (missingFields.length > 0) {
      showAlert(`Please fill in the following required fields:\n\n${missingFields.join('\n')}`, 'warning');
      return;
    }

    const accessToken = localStorage.getItem('access_token');
    if (!accessToken) {
      showAlert('Authorization token missing. Please log in again.', 'error');
      return;
    }

    setIsAddingService(true);
    setIsLoadingAPI(true);
    setLoadingMessage('Adding service...');

    try {
      // Create FormData object
      const formDataToSend = new FormData();
      
      // Add text fields
      formDataToSend.append('name', formData.name);
      formDataToSend.append('contact', formData.contact);
      if (formData.email) {
        formDataToSend.append('email', formData.email);
      }
      formDataToSend.append('address', formData.address);
      formDataToSend.append('city', formData.city);
      // Convert services string to tags array and send as JSON
      const tagsArray = formData.services.split(',').map(s => s.trim()).filter(s => s);
      formDataToSend.append('tags', JSON.stringify(tagsArray));
      if (formData.service_type) {
        formDataToSend.append('service_type', formData.service_type);
      }
      if (formData.website) {
        formDataToSend.append('website', formData.website);
      }
      if (formData.description) {
        formDataToSend.append('description', formData.description);
      }
      if (formData.service_type !== 'CLIENT_SIDE' && formData.venue && formData.venue.length > 0) {
        formData.venue.forEach((id) => formDataToSend.append('venue', Number(id)));
      }

      // Add file fields (photos and logo)
      if (formData.photos && formData.photos.length > 0) {
        formData.photos.forEach((photo) => {
          if (photo instanceof File) {
            formDataToSend.append('photos', photo);
          }
        });
      }
      if (formData.logo && formData.logo instanceof File) {
        formDataToSend.append('logo', formData.logo);
      }

      // Add quick_info as JSON string or individual fields
      if (formData.quick_info) {
        if (formData.quick_info.starting_price_from) {
          formDataToSend.append('starting_price_from', formData.quick_info.starting_price_from);
        }
        if (formData.quick_info.response_time) {
          formDataToSend.append('response_time', formData.quick_info.response_time);
        }
        if (formData.quick_info.advance_booking) {
          formDataToSend.append('advance_booking', formData.quick_info.advance_booking);
        }
        if (formData.quick_info.cancellation) {
          formDataToSend.append('cancellation', formData.quick_info.cancellation);
        }
      }

      // Make API POST request
      const response = await axios.post(
        `${import.meta.env.VITE_BASEURL_CARE}/api/catalog/services/`,
        formDataToSend,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      // Handle successful response
      if (response.data) {
        showAlert('Service added successfully!', 'success');
        resetForm();
        setShowAddModal(false);
        await loadServices(); // Reload to update the list
      }
    } catch (error) {
      const errorMessage = error.response?.data?.message || 
                          error.response?.data?.detail || 
                          error.message || 
                          'Failed to add service. Please try again.';
      showAlert(errorMessage, 'error');
    } finally {
      setIsAddingService(false);
      setIsLoadingAPI(false);
      setLoadingMessage('');
    }
  };

  const handleEditService = async (service) => {
    if (!service || !service.id) {
      showAlert('Service ID is missing. Cannot edit.', 'warning');
      return;
    }

    const accessToken = localStorage.getItem('access_token');
    if (!accessToken) {
      showAlert('Authorization token missing. Please log in again.', 'error');
      return;
    }

    setIsLoadingServiceDetails(true);
    setIsLoadingAPI(true);
    setLoadingMessage('Loading service details...');
    setShowEditModal(true);
    setEditingService(service); // Set temporarily for loading state

    try {
      // Fetch the specific service details from API
      const response = await axios.get(
        `${import.meta.env.VITE_BASEURL_CARE}/api/catalog/services/${service.id}/`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      const serviceData = response.data;

      // Parse place into address and city if needed
      let address = serviceData.address || '';
      let city = serviceData.city || '';
      if (!address && !city && serviceData.place) {
        const parts = serviceData.place.split(',').map(s => s.trim());
        if (parts.length >= 2) {
          address = parts.slice(0, -1).join(', ');
          city = parts[parts.length - 1];
        } else {
          address = serviceData.place;
        }
      }
      
      // Get all photos from photos array - photos is array of objects with image field
      const photosArray = (serviceData.photos && Array.isArray(serviceData.photos) && serviceData.photos.length > 0)
        ? serviceData.photos.map(p => p.image || p).filter(Boolean)
        : [];

      // Get tags or services
      const tagsOrServices = Array.isArray(serviceData.tags) && serviceData.tags.length > 0
        ? serviceData.tags
        : (Array.isArray(serviceData.services) ? serviceData.services : []);

      setFormData({
        name: serviceData.name || '',
        contact: serviceData.contact || '',
        email: serviceData.email || '',
        address: address,
        city: city,
        services: tagsOrServices.join(', '),
        service_type: serviceData.service_type || '',
        venue: Array.isArray(serviceData.venue) ? serviceData.venue.map(Number) : (serviceData.venue != null ? [Number(serviceData.venue)] : (serviceData.location != null ? [Number(serviceData.location)] : [])),
        is_active: serviceData.is_active !== undefined ? Boolean(serviceData.is_active) : true,
        photos: photosArray,
        logo: serviceData.logo || null,
        website: serviceData.website || '',
        description: serviceData.description || '',
        quick_info: serviceData.quick_info && typeof serviceData.quick_info === 'object' ? {
          starting_price_from: serviceData.quick_info.starting_price_from || '',
          response_time: serviceData.quick_info.response_time || '',
          advance_booking: serviceData.quick_info.advance_booking || '',
          cancellation: serviceData.quick_info.cancellation || ''
        } : {
          starting_price_from: serviceData.starting_price_from || '',
          response_time: serviceData.response_time || '',
          advance_booking: serviceData.advance_booking || '',
          cancellation: serviceData.cancellation || ''
        }
      });

      setEditingService(serviceData); // Set the fetched service data
    } catch (error) {
      const errorMessage = error.response?.data?.message || 
                          error.response?.data?.detail || 
                          error.message || 
                          'Failed to fetch service details.';
      showAlert(errorMessage, 'error');
      setShowEditModal(false);
      setEditingService(null);
    } finally {
      setIsLoadingServiceDetails(false);
      setIsLoadingAPI(false);
      setLoadingMessage('');
    }
  };

  const handleUpdateService = async () => {
    const missingFields = [];
    if (!formData.name || !formData.name.trim()) missingFields.push('Service Name');
    if (!formData.contact || !formData.contact.trim()) missingFields.push('Contact Number');
    if (!formData.address || !formData.address.trim()) missingFields.push('Address');
    if (!formData.city || !formData.city.trim()) missingFields.push('City');
    if (!formData.services || !formData.services.trim()) missingFields.push('Services/Tags');

    if (missingFields.length > 0) {
      showAlert(`Please fill in the following required fields:\n\n${missingFields.join('\n')}`, 'warning');
      return;
    }

    if (!editingService || !editingService.id) {
      showAlert('Service ID is missing. Cannot update.', 'warning');
      return;
    }

    const accessToken = localStorage.getItem('access_token');
    if (!accessToken) {
      showAlert('Authorization token missing. Please log in again.', 'error');
      return;
    }

    setIsUpdatingService(true);
    setIsLoadingAPI(true);
    setLoadingMessage('Updating service...');

    try {
      // Create FormData object
      const formDataToSend = new FormData();
      
      // Add text fields
      formDataToSend.append('name', formData.name);
      formDataToSend.append('contact', formData.contact);
      if (formData.email) {
        formDataToSend.append('email', formData.email);
      }
      formDataToSend.append('address', formData.address);
      formDataToSend.append('city', formData.city);
      // Convert services string to tags array and send as JSON
      const tagsArray = formData.services.split(',').map(s => s.trim()).filter(s => s);
      formDataToSend.append('tags', JSON.stringify(tagsArray));
      if (formData.service_type) {
        formDataToSend.append('service_type', formData.service_type);
      }
      if (formData.website) {
        formDataToSend.append('website', formData.website);
      }
      if (formData.description) {
        formDataToSend.append('description', formData.description);
      }
      if (formData.service_type !== 'CLIENT_SIDE' && formData.venue && formData.venue.length > 0) {
        formData.venue.forEach((id) => formDataToSend.append('venue', Number(id)));
      }
      formDataToSend.append('is_active', formData.is_active);

      // Add file fields (photos and logo) - only if new files are selected
      if (formData.photos && formData.photos.length > 0) {
        formData.photos.forEach((photo) => {
          if (photo instanceof File) {
            formDataToSend.append('photos', photo); // Use 'photos' (plural) for API
          }
        });
      }
      if (formData.logo && formData.logo instanceof File) {
        formDataToSend.append('logo', formData.logo);
      }

      // Add quick_info fields
      if (formData.quick_info) {
        if (formData.quick_info.starting_price_from) {
          formDataToSend.append('starting_price_from', formData.quick_info.starting_price_from);
        }
        if (formData.quick_info.response_time) {
          formDataToSend.append('response_time', formData.quick_info.response_time);
        }
        if (formData.quick_info.advance_booking) {
          formDataToSend.append('advance_booking', formData.quick_info.advance_booking);
        }
        if (formData.quick_info.cancellation) {
          formDataToSend.append('cancellation', formData.quick_info.cancellation);
        }
      }

      // Make API PUT request
      const response = await axios.put(
        `${import.meta.env.VITE_BASEURL_CARE}/api/catalog/services/${editingService.id}/`,
        formDataToSend,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      // Handle successful response
      if (response.data) {
        showAlert('Service updated successfully!', 'success');
        resetForm();
        setShowEditModal(false);
        setEditingService(null);
        await loadServices(); // Reload to update the list
      }
    } catch (error) {
      const errorMessage = error.response?.data?.message || 
                          error.response?.data?.detail || 
                          error.message || 
                          'Failed to update service. Please try again.';
      showAlert(errorMessage, 'error');
    } finally {
      setIsUpdatingService(false);
      setIsLoadingAPI(false);
      setLoadingMessage('');
    }
  };

  const handleToggleServiceActive = async (sp) => {
    const serviceId = sp?.id;
    if (!serviceId || togglingActiveId != null) return;

    const accessToken = localStorage.getItem('access_token');
    if (!accessToken) {
      showAlert('Authorization token missing. Please log in again.', 'error');
      return;
    }

    const wasActive = parseServiceIsActive(sp.is_active);
    const nextActive = !wasActive;

    setTogglingActiveId(serviceId);
    setAdminServices((prev) =>
      prev.map((s) => (s.id === serviceId ? { ...s, is_active: nextActive } : s))
    );

    try {
      const formDataToSend = new FormData();
      formDataToSend.append('is_active', nextActive ? 'true' : 'false');

      await axios.patch(
        `${import.meta.env.VITE_BASEURL_CARE}/api/catalog/services/${serviceId}/`,
        formDataToSend,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
    } catch (error) {
      setAdminServices((prev) =>
        prev.map((s) => (s.id === serviceId ? { ...s, is_active: wasActive } : s))
      );
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.detail ||
        error.message ||
        'Failed to update service status.';
      showAlert(errorMessage, 'error');
    } finally {
      setTogglingActiveId(null);
    }
  };

  const handleDeleteService = async (serviceId) => {
    if (!window.confirm('Are you sure you want to delete this service?')) {
      return;
    }

    const accessToken = localStorage.getItem('access_token');
    if (!accessToken) {
      showAlert('Authorization token missing. Please log in again.', 'error');
      return;
    }

    setIsDeletingService(true);
    setIsLoadingAPI(true);
    setLoadingMessage('Deleting service...');

    try {
      await axios.delete(
        `${import.meta.env.VITE_BASEURL_CARE}/api/catalog/services/${serviceId}/`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      showAlert('Service deleted successfully!', 'success');
      await loadServices(); // Reload to update the list
    } catch (error) {
      const errorMessage = error.response?.data?.message || 
                          error.response?.data?.detail || 
                          error.message || 
                          'Failed to delete service. Please try again.';
      showAlert(errorMessage, 'error');
    } finally {
      setIsDeletingService(false);
      setIsLoadingAPI(false);
      setLoadingMessage('');
    }
  };

  // Server-side pagination: adminServices is the current page only

  useEffect(() => {
    setColumnOrder((prev) => {
      const next = [...prev];
      DEFAULT_COLUMN_ORDER.forEach((id) => {
        if (!next.includes(id)) {
          const preferredIndex = DEFAULT_COLUMN_ORDER.indexOf(id);
          const insertAt = Math.min(preferredIndex, next.length);
          next.splice(insertAt, 0, id);
        }
      });
      return next;
    });
    setColumnVisibility((prev) => {
      const next = { ...prev };
      SERVICE_TABLE_COLUMNS.forEach((col) => {
        if (next[col.id] === undefined) next[col.id] = true;
      });
      return next;
    });
  }, []);

  const visibleServiceColumns = useMemo(
    () =>
      columnOrder
        .map((id) => SERVICE_TABLE_COLUMNS.find((col) => col.id === id))
        .filter((col) => col && columnVisibility[col.id] !== false),
    [columnOrder, columnVisibility]
  );

  useEffect(() => {
    if (!showColumnChooser) return;
    const onDocClick = (event) => {
      if (columnChooserRef.current && !columnChooserRef.current.contains(event.target)) {
        setShowColumnChooser(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [showColumnChooser]);

  const exportServicesExcel = () => {
    const rows = adminServices.map((sp) => ({
      Name: sp.name || '',
      'Locality type': formatLocalityType(sp),
      Venues: isInHouseService(sp) ? serviceVenueLabels(sp, locations).join(', ') : '',
      Location: serviceLocation(sp),
      Contact: sp.contact || '',
      Website: sp.website || '',
      Tags: serviceTags(sp).join(', '),
      Active: parseServiceIsActive(sp.is_active) ? 'Yes' : 'No',
    }));
    const sheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'Services');
    XLSX.writeFile(workbook, `services-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <>
    <div className="py-3 px-1 relative">
      {/* Global Loading Overlay */}
      {isLoadingAPI && (
        <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-lg p-6 shadow-xl flex flex-col items-center gap-4 min-w-[200px]">
            <div className="relative">
              <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
            </div>
            <p className="text-gray-700 font-medium">{loadingMessage || 'Loading...'}</p>
          </div>
        </div>
      )}
      
      <div className="max-w-7xl mx-auto">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative" ref={columnChooserRef}>
              <button
                type="button"
                onClick={() => setShowColumnChooser((prev) => !prev)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                <FiColumns className="h-3.5 w-3.5" />
                Column chooser
              </button>
              {showColumnChooser ? (
                <div className="absolute left-0 z-20 mt-1 w-52 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
                  {SERVICE_TABLE_COLUMNS.map((col) => (
                    <label
                      key={col.id}
                      className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={columnVisibility[col.id] !== false}
                        onChange={() =>
                          setColumnVisibility((prev) => ({
                            ...prev,
                            [col.id]: prev[col.id] === false ? true : false,
                          }))
                        }
                        className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      {col.label}
                    </label>
                  ))}
                </div>
              ) : null}
            </div>
            <button
              type="button"
              onClick={exportServicesExcel}
              disabled={!adminServices.length}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <FiDownload className="h-3.5 w-3.5" />
              Export Excel
            </button>
            <span className="text-xs text-slate-500">
              Drag column headers to reorder
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white shadow transition-colors hover:bg-green-700"
          >
            <FiPlus className="h-4 w-4" />
            Add Service
          </button>
        </div>

        <div className="flex flex-col gap-2">
          {isLoadingServices ? (
            <div className="rounded-lg bg-white p-8 text-center text-gray-600">Loading services...</div>
          ) : servicesError ? (
            <div className="rounded-lg bg-white p-8 text-center text-red-600">{servicesError}</div>
          ) : adminServices.length > 0 ? (
              <div className="overflow-x-auto rounded-lg bg-white shadow-sm ring-1 ring-gray-200">
                <table className="w-full min-w-[860px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50 text-[11px] font-semibold uppercase tracking-wide text-gray-700">
                      {visibleServiceColumns.map((col) => (
                        <th
                          key={col.id}
                          draggable
                          onDragStart={(e) => {
                            setDragColId(col.id);
                            e.dataTransfer.effectAllowed = 'move';
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = 'move';
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            if (!dragColId || dragColId === col.id) return;
                            setColumnOrder((prev) => reorderColumns(prev, dragColId, col.id));
                            setDragColId(null);
                          }}
                          onDragEnd={() => setDragColId(null)}
                          className={`cursor-grab px-3 py-2.5 active:cursor-grabbing ${
                            col.id === 'photo'
                              ? 'w-[5.5rem]'
                              : col.id === 'active'
                                ? 'w-20 text-center'
                                : col.id === 'actions'
                                  ? 'w-20 text-right'
                                  : col.id === 'website'
                                    ? 'w-24'
                                    : 'min-w-[110px]'
                          } ${dragColId === col.id ? 'opacity-50' : ''}`}
                          title="Drag to reorder"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <FiMove
                              className="h-3 w-3 shrink-0 text-slate-400"
                              aria-hidden
                            />
                            <span>{col.label}</span>
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {adminServices.map((sp) => {
                      const tags = serviceTags(sp);
                      const isActive = parseServiceIsActive(sp.is_active);
                      const isToggling = togglingActiveId === sp.id;
                      const photoUrls = servicePhotoUrls(sp);
                      const localityType = formatLocalityType(sp);
                      return (
                        <tr key={sp.id} className="transition-colors hover:bg-gray-50/80">
                          {visibleServiceColumns.map((col) => {
                            if (col.id === 'photo') {
                              return (
                                <td key={col.id} className="px-3 py-2 align-middle">
                                  <ServicePhotoCarousel
                                    urls={photoUrls}
                                    name={sp.name || 'Service'}
                                    onOpen={(startIndex) =>
                                      setPhotoLightbox({
                                        urls: photoUrls,
                                        name: sp.name || 'Service',
                                        startIndex,
                                      })
                                    }
                                  />
                                </td>
                              );
                            }
                            if (col.id === 'name') {
                              return (
                                <td key={col.id} className="px-3 py-2 align-middle">
                                  <span className="line-clamp-2 font-semibold text-gray-900">
                                    {sp.name}
                                  </span>
                                </td>
                              );
                            }
                            if (col.id === 'locality_type') {
                              return (
                                <td key={col.id} className="px-3 py-2 align-middle text-gray-700">
                                  {localityType}
                                </td>
                              );
                            }
                            if (col.id === 'venues') {
                              const venueLabels = serviceVenueLabels(sp, locations);
                              const visibleVenues = venueLabels.slice(0, 2);
                              const extraCount = venueLabels.length - visibleVenues.length;
                              return (
                                <td key={col.id} className="px-3 py-2 align-middle text-gray-700">
                                  {isInHouseService(sp) && venueLabels.length > 0 ? (
                                    <div
                                      className="max-w-[200px]"
                                      title={venueLabels.join('\n')}
                                    >
                                      <ul className="space-y-0.5">
                                        {visibleVenues.map((label) => (
                                          <li
                                            key={label}
                                            className="truncate text-[11px] leading-4 text-slate-700"
                                          >
                                            {label}
                                          </li>
                                        ))}
                                      </ul>
                                      {extraCount > 0 ? (
                                        <p className="mt-0.5 text-[10px] font-medium text-slate-500">
                                          +{extraCount} more
                                        </p>
                                      ) : null}
                                    </div>
                                  ) : (
                                    <span className="text-gray-400">—</span>
                                  )}
                                </td>
                              );
                            }
                            if (col.id === 'location') {
                              return (
                                <td key={col.id} className="px-3 py-2 align-middle text-gray-700">
                                  <div className="flex max-w-[200px] items-start gap-1">
                                    <FiMapPin className="mt-0.5 h-3 w-3 shrink-0 text-gray-500" />
                                    <span className="line-clamp-2">{serviceLocation(sp)}</span>
                                  </div>
                                </td>
                              );
                            }
                            if (col.id === 'contact') {
                              return (
                                <td key={col.id} className="px-3 py-2 align-middle text-gray-700">
                                  <div className="flex items-center gap-1">
                                    <FiPhone className="h-3 w-3 shrink-0 text-gray-500" />
                                    <span>{sp.contact || 'N/A'}</span>
                                  </div>
                                </td>
                              );
                            }
                            if (col.id === 'website') {
                              return (
                                <td key={col.id} className="px-3 py-2 align-middle">
                                  {sp.website && String(sp.website).trim() !== '' ? (
                                    <a
                                      href={sp.website}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-0.5 font-medium text-blue-600 hover:text-blue-800"
                                      title={sp.website}
                                    >
                                      <FiGlobe className="h-3 w-3 shrink-0" />
                                      Link
                                    </a>
                                  ) : (
                                    <span className="text-gray-400">—</span>
                                  )}
                                </td>
                              );
                            }
                            if (col.id === 'tags') {
                              return (
                                <td key={col.id} className="px-3 py-2 align-middle">
                                  <div className="flex items-start gap-1">
                                    <FiBriefcase className="mt-0.5 h-3 w-3 shrink-0 text-gray-500" />
                                    <div className="flex flex-wrap gap-0.5">
                                      {tags.length > 0 ? (
                                        tags.slice(0, 3).map((s, idx) => (
                                          <span
                                            key={idx}
                                            className="rounded-full bg-gray-50 px-1 py-0.5 text-[9px] text-gray-700 ring-1 ring-gray-200"
                                          >
                                            {s}
                                          </span>
                                        ))
                                      ) : (
                                        <span className="text-[10px] italic text-gray-400">No tags</span>
                                      )}
                                    </div>
                                  </div>
                                </td>
                              );
                            }
                            if (col.id === 'active') {
                              return (
                                <td key={col.id} className="px-3 py-2 align-middle text-center">
                                  <button
                                    type="button"
                                    role="switch"
                                    aria-checked={isActive}
                                    aria-label={`${isActive ? 'Deactivate' : 'Activate'} ${sp.name}`}
                                    disabled={isToggling || isDeletingService}
                                    onClick={() => handleToggleServiceActive(sp)}
                                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                                      isActive ? 'bg-green-500' : 'bg-gray-300'
                                    }`}
                                  >
                                    <span
                                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                                        isActive ? 'translate-x-5' : 'translate-x-0.5'
                                      }`}
                                    />
                                  </button>
                                </td>
                              );
                            }
                            if (col.id === 'actions') {
                              return (
                                <td key={col.id} className="px-3 py-2 align-middle text-right">
                                  <div className="inline-flex justify-end gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleEditService(sp)}
                                      className="rounded p-1 text-gray-600 transition-colors hover:bg-blue-50 hover:text-blue-600"
                                      title="Edit Service"
                                    >
                                      <FiEdit2 className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteService(sp.id)}
                                      disabled={isDeletingService}
                                      className={`rounded p-1 text-gray-600 transition-colors hover:bg-red-50 hover:text-red-600 ${
                                        isDeletingService ? 'cursor-not-allowed opacity-50' : ''
                                      }`}
                                      title={isDeletingService ? 'Deleting...' : 'Delete Service'}
                                    >
                                      <FiTrash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </td>
                              );
                            }
                            return null;
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="rounded-lg bg-white p-8 text-center text-gray-600">No services found.</div>
            )}
        </div>
        {adminServices.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-4">
            <div className="text-sm text-gray-600">
              Showing{' '}
              <span className="font-semibold">
                {(servicesPagination.current_page - 1) * ITEMS_PER_PAGE + 1}-
                {(servicesPagination.current_page - 1) * ITEMS_PER_PAGE + adminServices.length}
              </span>{' '}
              of <span className="font-semibold">{servicesPagination.count}</span> services
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => loadServices(servicesPagination.previous)}
                disabled={!servicesPagination.previous}
                className={`px-4 py-2 rounded-lg border text-sm font-semibold transition-colors ${
                  !servicesPagination.previous
                    ? 'border-gray-200 text-gray-400 cursor-not-allowed'
                    : 'border-gray-300 text-gray-700 hover:bg-gray-50'
                }`}
              >
                Previous
              </button>
              <span className="text-sm font-semibold text-gray-700">
                Page {servicesPagination.current_page} of {servicesPagination.total_pages}
              </span>
              <button
                onClick={() => loadServices(servicesPagination.next)}
                disabled={!servicesPagination.next}
                className={`px-4 py-2 rounded-lg border text-sm font-semibold transition-colors ${
                  !servicesPagination.next
                    ? 'border-gray-200 text-gray-400 cursor-not-allowed'
                    : 'border-gray-300 text-gray-700 hover:bg-gray-50'
                }`}
              >
                Next
              </button>
            </div>
          </div>
        )}

        {/* Edit Service Modal */}
        {showEditModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto px-4">
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={() => { setShowEditModal(false); resetForm(); setEditingService(null); setIsLoadingServiceDetails(false); }} />
            <div className="relative w-full max-w-2xl bg-white rounded-xl shadow-2xl">
              <div className="flex justify-between items-center p-6 border-b border-gray-200">
                <h2 className="text-xl font-semibold text-gray-900">Edit Service</h2>
                <button
                  onClick={() => { setShowEditModal(false); resetForm(); setEditingService(null); setIsLoadingServiceDetails(false); }}
                  className="text-gray-400 hover:text-gray-600 transition-colors duration-200"
                >
                  <FiX className="h-6 w-6" />
                </button>
              </div>
              
              {isLoadingServiceDetails ? (
                <div className="p-12 text-center">
                  <div className="text-gray-600 text-lg">Loading service details...</div>
                </div>
              ) : (
                <>
              <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Service Name *</label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({...formData, name: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="Enter service name"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Contact Number *</label>
                    <input
                      type="tel"
                      value={formData.contact}
                      onChange={(e) => setFormData({...formData, contact: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="+91 98765 43210"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({...formData, email: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="example@email.com"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Address *</label>
                    <input
                      type="text"
                      value={formData.address}
                      onChange={(e) => setFormData({...formData, address: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="Street address"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">City *</label>
                    <input
                      type="text"
                      value={formData.city}
                      onChange={(e) => setFormData({...formData, city: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="City, State"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Service Type</label>
                    <select
                      value={formData.service_type}
                      onChange={(e) => {
                        const nextType = e.target.value;
                        setFormData({
                          ...formData,
                          service_type: nextType,
                          venue: nextType === 'CLIENT_SIDE' ? [] : formData.venue,
                        });
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="">Select Service Type</option>
                      {SERVICE_TYPE_OPTIONS.map((type) => (
                        <option key={type} value={type}>{type}</option>
                      ))}
                    </select>
                  </div>

                  {formData.service_type !== 'CLIENT_SIDE' && (
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Venues (optional, select multiple)</label>
                    {isLoadingLocations ? (
                      <p className="text-sm text-gray-500 py-2">Loading venues...</p>
                    ) : (
                      <div className="border border-gray-300 rounded-lg p-3 max-h-48 overflow-y-auto bg-gray-50">
                        {locations.length === 0 ? (
                          <p className="text-sm text-gray-500">No venues available</p>
                        ) : (
                          <div className="space-y-2">
                            {locations.map((loc) => {
                              const venueId = Number(loc.id);
                              const checked = formData.venue.includes(venueId);
                              return (
                                <label
                                  key={loc.id}
                                  className={`flex items-center gap-3 px-3 py-2 rounded-md cursor-pointer hover:bg-gray-100 ${checked ? 'bg-blue-50' : ''}`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => {
                                      const next = checked
                                        ? formData.venue.filter((id) => id !== venueId)
                                        : [...formData.venue, venueId];
                                      setFormData({ ...formData, venue: next });
                                    }}
                                    className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                  />
                                  <span className="text-sm text-gray-800">
                                    {loc.name || loc.location?.locality || 'Venue'}{loc.location?.locality ? ` (${loc.location.locality})` : ''}
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                    {formData.venue.length > 0 && (
                      <p className="text-xs text-gray-600 mt-1">{formData.venue.length} venue(s) selected</p>
                    )}
                  </div>
                  )}
                  
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Photos (Multiple)</label>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={isCompressingPhotos}
                      onChange={handlePhotoChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      {isCompressingPhotos ? (
                        <span className="inline-flex items-center gap-1.5 text-indigo-700">
                          <FiLoader className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
                          Compressing photos…
                        </span>
                      ) : (
                        'Photos are compressed before upload. Existing photos stay below.'
                      )}
                    </p>
                    {formData.photos.length > 0 && (
                      <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {formData.photos.map((photo, index) => {
                          const previewUrl = photo instanceof File 
                            ? URL.createObjectURL(photo) 
                            : photo;
                          return (
                            <div key={index} className="relative group">
                              <img
                                src={previewUrl}
                                alt={`Photo ${index + 1}`}
                                className="w-full h-32 object-cover rounded-lg border border-gray-300"
                                onError={(e) => {
                                  e.target.style.display = 'none';
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => handleRemovePhoto(index)}
                                disabled={isCompressingPhotos}
                                className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-50"
                                title="Remove photo"
                              >
                                <FiX className="w-3 h-3" />
                              </button>
                              {photo instanceof File && (
                                <p className="text-xs text-gray-500 mt-1 truncate" title={photo.name}>
                                  {photo.name}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Logo</label>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={isCompressingLogo}
                      onChange={handleLogoChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                    />
                    {isCompressingLogo ? (
                      <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-indigo-700">
                        <FiLoader className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
                        Compressing logo…
                      </p>
                    ) : null}
                    {getLogoPreview && (
                      <div className="mt-2">
                        <img
                          src={getLogoPreview}
                          alt="Logo preview"
                          className="w-32 h-32 object-contain rounded-lg border border-gray-300 bg-gray-50"
                          onError={(e) => {
                            e.target.style.display = 'none';
                          }}
                        />
                        {formData.logo instanceof File && (
                          <p className="text-xs text-gray-500 mt-1">Selected: {formData.logo.name}</p>
                        )}
                      </div>
                    )}
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Website URL</label>
                    <input
                      type="url"
                      value={formData.website}
                      onChange={(e) => setFormData({...formData, website: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="https://example.com"
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({...formData, description: e.target.value})}
                    rows="4"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter service description"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Services/Tags *</label>
                  <input
                    type="text"
                    value={formData.services}
                    onChange={(e) => setFormData({...formData, services: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Home Care, Nursing Care, Physiotherapy, Medical Equipment (comma separated)"
                  />
                  <p className="text-xs text-gray-500 mt-1">Separate multiple services with commas</p>
                </div>

                {editingService && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Active</label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.is_active}
                        onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                        className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-sm text-gray-700">Service is active</span>
                    </label>
                  </div>
                )}
                
                <div className="border-t pt-4">
                  <label className="block text-sm font-medium text-gray-700 mb-3">Quick Info</label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Starting Price From</label>
                      <input
                        type="text"
                        value={formData.quick_info.starting_price_from}
                        onChange={(e) => setFormData({
                          ...formData,
                          quick_info: { ...formData.quick_info, starting_price_from: e.target.value }
                        })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        placeholder="e.g., ₹5000"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Response Time</label>
                      <input
                        type="text"
                        value={formData.quick_info.response_time}
                        onChange={(e) => setFormData({
                          ...formData,
                          quick_info: { ...formData.quick_info, response_time: e.target.value }
                        })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        placeholder="e.g., 24 hours"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Advance Booking</label>
                      <input
                        type="text"
                        value={formData.quick_info.advance_booking}
                        onChange={(e) => setFormData({
                          ...formData,
                          quick_info: { ...formData.quick_info, advance_booking: e.target.value }
                        })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        placeholder="e.g., 7 days"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Cancellation</label>
                      <input
                        type="text"
                        value={formData.quick_info.cancellation}
                        onChange={(e) => setFormData({
                          ...formData,
                          quick_info: { ...formData.quick_info, cancellation: e.target.value }
                        })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        placeholder="e.g., Free cancellation"
                      />
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="flex justify-end gap-3 p-6 border-t border-gray-200">
                <button
                  onClick={() => { setShowEditModal(false); resetForm(); setEditingService(null); setIsLoadingServiceDetails(false); }}
                  className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors duration-200"
                >
                  Cancel
                </button>
                <button
                  onClick={handleUpdateService}
                  disabled={isLoadingServiceDetails || isUpdatingService || isCompressingPhotos || isCompressingLogo}
                  className={`px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  {isUpdatingService ? 'Updating...' : isCompressingPhotos || isCompressingLogo ? 'Compressing…' : 'Update Service'}
                </button>
              </div>
              </>
              )}
            </div>
          </div>
        )}

        {/* Add Service Modal */}
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto px-4">
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={() => { setShowAddModal(false); resetForm(); }} />
            <div className="relative w-full max-w-2xl bg-white rounded-xl shadow-2xl">
              <div className="flex justify-between items-center p-6 border-b border-gray-200">
                <h2 className="text-xl font-semibold text-gray-900">Add New Service</h2>
                <button
                  onClick={() => { setShowAddModal(false); resetForm(); }}
                  className="text-gray-400 hover:text-gray-600 transition-colors duration-200"
                >
                  <FiX className="h-6 w-6" />
                </button>
              </div>
              
              <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Service Name *</label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({...formData, name: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="Enter service name"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Contact Number *</label>
                    <input
                      type="tel"
                      value={formData.contact}
                      onChange={(e) => setFormData({...formData, contact: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="+91 98765 43210"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({...formData, email: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="example@email.com"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Address *</label>
                    <input
                      type="text"
                      value={formData.address}
                      onChange={(e) => setFormData({...formData, address: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="Street address"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">City *</label>
                    <input
                      type="text"
                      value={formData.city}
                      onChange={(e) => setFormData({...formData, city: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="City, State"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Service Type</label>
                    <select
                      value={formData.service_type}
                      onChange={(e) => {
                        const nextType = e.target.value;
                        setFormData({
                          ...formData,
                          service_type: nextType,
                          venue: nextType === 'CLIENT_SIDE' ? [] : formData.venue,
                        });
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="">Select Service Type</option>
                      {SERVICE_TYPE_OPTIONS.map((type) => (
                        <option key={type} value={type}>{type}</option>
                      ))}
                    </select>
                  </div>

                  {formData.service_type !== 'CLIENT_SIDE' && (
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Venues (optional, select multiple)</label>
                    {isLoadingLocations ? (
                      <p className="text-sm text-gray-500 py-2">Loading venues...</p>
                    ) : (
                      <div className="border border-gray-300 rounded-lg p-3 max-h-48 overflow-y-auto bg-gray-50">
                        {locations.length === 0 ? (
                          <p className="text-sm text-gray-500">No venues available</p>
                        ) : (
                          <div className="space-y-2">
                            {locations.map((loc) => {
                              const venueId = Number(loc.id);
                              const checked = formData.venue.includes(venueId);
                              return (
                                <label
                                  key={loc.id}
                                  className={`flex items-center gap-3 px-3 py-2 rounded-md cursor-pointer hover:bg-gray-100 ${checked ? 'bg-blue-50' : ''}`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => {
                                      const next = checked
                                        ? formData.venue.filter((id) => id !== venueId)
                                        : [...formData.venue, venueId];
                                      setFormData({ ...formData, venue: next });
                                    }}
                                    className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                  />
                                  <span className="text-sm text-gray-800">
                                    {loc.name || loc.location?.locality || 'Venue'}{loc.location?.locality ? ` (${loc.location.locality})` : ''}
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                    {formData.venue.length > 0 && (
                      <p className="text-xs text-gray-600 mt-1">{formData.venue.length} venue(s) selected</p>
                    )}
                  </div>
                  )}
                  
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Photos (Multiple)</label>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={isCompressingPhotos}
                      onChange={handlePhotoChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      {isCompressingPhotos ? (
                        <span className="inline-flex items-center gap-1.5 text-indigo-700">
                          <FiLoader className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
                          Compressing photos…
                        </span>
                      ) : (
                        'Photos are compressed before upload. You can select multiple at once.'
                      )}
                    </p>
                    {formData.photos.length > 0 && (
                      <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {formData.photos.map((photo, index) => {
                          const previewUrl = photo instanceof File 
                            ? URL.createObjectURL(photo) 
                            : photo;
                          return (
                            <div key={index} className="relative group">
                              <img
                                src={previewUrl}
                                alt={`Photo ${index + 1}`}
                                className="w-full h-32 object-cover rounded-lg border border-gray-300"
                                onError={(e) => {
                                  e.target.style.display = 'none';
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => handleRemovePhoto(index)}
                                disabled={isCompressingPhotos}
                                className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-50"
                                title="Remove photo"
                              >
                                <FiX className="w-3 h-3" />
                              </button>
                              {photo instanceof File && (
                                <p className="text-xs text-gray-500 mt-1 truncate" title={photo.name}>
                                  {photo.name}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Logo</label>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={isCompressingLogo}
                      onChange={handleLogoChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                    />
                    {isCompressingLogo ? (
                      <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-indigo-700">
                        <FiLoader className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
                        Compressing logo…
                      </p>
                    ) : null}
                    {getLogoPreview && (
                      <div className="mt-2">
                        <img
                          src={getLogoPreview}
                          alt="Logo preview"
                          className="w-32 h-32 object-contain rounded-lg border border-gray-300 bg-gray-50"
                          onError={(e) => {
                            e.target.style.display = 'none';
                          }}
                        />
                        {formData.logo instanceof File && (
                          <p className="text-xs text-gray-500 mt-1">Selected: {formData.logo.name}</p>
                        )}
                      </div>
                    )}
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Website URL</label>
                    <input
                      type="url"
                      value={formData.website}
                      onChange={(e) => setFormData({...formData, website: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="https://example.com"
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({...formData, description: e.target.value})}
                    rows="4"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter service description"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Services/Tags *</label>
                  <input
                    type="text"
                    value={formData.services}
                    onChange={(e) => setFormData({...formData, services: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Home Care, Nursing Care, Physiotherapy, Medical Equipment (comma separated)"
                  />
                  <p className="text-xs text-gray-500 mt-1">Separate multiple services with commas</p>
                </div>

                {editingService && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Active</label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.is_active}
                        onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                        className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-sm text-gray-700">Service is active</span>
                    </label>
                  </div>
                )}
                
                <div className="border-t pt-4">
                  <label className="block text-sm font-medium text-gray-700 mb-3">Quick Info</label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Starting Price From</label>
                      <input
                        type="text"
                        value={formData.quick_info.starting_price_from}
                        onChange={(e) => setFormData({
                          ...formData,
                          quick_info: { ...formData.quick_info, starting_price_from: e.target.value }
                        })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        placeholder="e.g., ₹5000"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Response Time</label>
                      <input
                        type="text"
                        value={formData.quick_info.response_time}
                        onChange={(e) => setFormData({
                          ...formData,
                          quick_info: { ...formData.quick_info, response_time: e.target.value }
                        })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        placeholder="e.g., 24 hours"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Advance Booking</label>
                      <input
                        type="text"
                        value={formData.quick_info.advance_booking}
                        onChange={(e) => setFormData({
                          ...formData,
                          quick_info: { ...formData.quick_info, advance_booking: e.target.value }
                        })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        placeholder="e.g., 7 days"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Cancellation</label>
                      <input
                        type="text"
                        value={formData.quick_info.cancellation}
                        onChange={(e) => setFormData({
                          ...formData,
                          quick_info: { ...formData.quick_info, cancellation: e.target.value }
                        })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        placeholder="e.g., Free cancellation"
                      />
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="flex justify-end gap-3 p-6 border-t border-gray-200">
                <button
                  onClick={() => { setShowAddModal(false); resetForm(); }}
                  className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors duration-200"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddService}
                  disabled={isAddingService || isCompressingPhotos || isCompressingLogo}
                  className={`px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  {isAddingService ? 'Adding...' : isCompressingPhotos || isCompressingLogo ? 'Compressing…' : 'Add Service'}
                </button>
              </div>
            </div>
        </div>
        )}
    </div>
  </div>
  {photoLightbox?.urls?.length ? (
    <ServicePhotoLightbox
      urls={photoLightbox.urls}
      name={photoLightbox.name}
      startIndex={photoLightbox.startIndex || 0}
      onClose={() => setPhotoLightbox(null)}
    />
  ) : null}
  <AlertModal open={alertState.open} type={alertState.type} message={alertState.message} onClose={closeAlert} />
  </>
);
};

export default ServiceDashboard;
