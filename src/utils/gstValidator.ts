// GSTIN Format: 2 digits (State Code) + 10 chars (PAN) + 1 char (Entity) + 1 char (Z default) + 1 char (Checksum)
// Total 15 characters: e.g. 2-digit State + 10-char PAN + Entity + Z + Checksum

export interface GSTValidationResult {
  isValid: boolean;
  stateCode: string;
  stateName: string;
  panNumber: string;
  entityType: string;
  formattedGstin: string;
  errorMessage?: string;
}

export const GST_STATE_CODES: Record<string, string> = {
  '01': 'Jammu and Kashmir',
  '02': 'Himachal Pradesh',
  '03': 'Punjab',
  '04': 'Chandigarh',
  '05': 'Uttarakhand',
  '06': 'Haryana',
  '07': 'Delhi',
  '08': 'Rajasthan',
  '09': 'Uttar Pradesh',
  '10': 'Bihar',
  '11': 'Sikkim',
  '12': 'Arunachal Pradesh',
  '13': 'Nagaland',
  '14': 'Manipur',
  '15': 'Mizoram',
  '16': 'Tripura',
  '17': 'Meghalaya',
  '18': 'Assam',
  '19': 'West Bengal',
  '20': 'Jharkhand',
  '21': 'Odisha',
  '22': 'Chhattisgarh',
  '23': 'Madhya Pradesh',
  '24': 'Gujarat',
  '25': 'Daman and Diu / Dadra and Nagar Haveli',
  '26': 'Dadra and Nagar Haveli and Daman and Diu',
  '27': 'Maharashtra',
  '28': 'Andhra Pradesh (Old)',
  '29': 'Karnataka',
  '30': 'Goa',
  '31': 'Lakshadweep',
  '32': 'Kerala',
  '33': 'Tamil Nadu',
  '34': 'Puducherry',
  '35': 'Andaman and Nicobar Islands',
  '36': 'Telangana',
  '37': 'Andhra Pradesh (New)',
  '38': 'Ladakh',
};

export function validateGSTIN(gstinInput: string): GSTValidationResult {
  if (!gstinInput) {
    return {
      isValid: false,
      stateCode: '',
      stateName: '',
      panNumber: '',
      entityType: '',
      formattedGstin: '',
      errorMessage: 'GSTIN cannot be empty',
    };
  }

  const cleanGstin = gstinInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');

  if (cleanGstin.length !== 15) {
    return {
      isValid: false,
      stateCode: '',
      stateName: '',
      panNumber: '',
      entityType: '',
      formattedGstin: cleanGstin,
      errorMessage: `GSTIN must be exactly 15 characters (Current length: ${cleanGstin.length})`,
    };
  }

  // Regex pattern for standard GSTIN
  const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
  
  const stateCode = cleanGstin.substring(0, 2);
  const stateName = GST_STATE_CODES[stateCode] || 'Unknown State Code';
  const panNumber = cleanGstin.substring(2, 12);
  const fourthCharPan = panNumber.charAt(3);

  let entityType = 'Business Entity';
  switch (fourthCharPan) {
    case 'P': entityType = 'Individual / Proprietorship'; break;
    case 'C': entityType = 'Company (Pvt Ltd / Ltd)'; break;
    case 'H': entityType = 'Hindu Undivided Family (HUF)'; break;
    case 'F': entityType = 'Partnership Firm / LLP'; break;
    case 'A': entityType = 'Association of Persons (AOP)'; break;
    case 'T': entityType = 'Trust'; break;
    case 'B': entityType = 'Body of Individuals (BOI)'; break;
    case 'L': entityType = 'Local Authority'; break;
    case 'G': entityType = 'Government Agency'; break;
    default: entityType = 'Registered Taxpayer Entity'; break;
  }

  if (!GST_STATE_CODES[stateCode]) {
    return {
      isValid: false,
      stateCode,
      stateName: 'Invalid State Code',
      panNumber,
      entityType,
      formattedGstin: cleanGstin,
      errorMessage: `Invalid State Code "${stateCode}". Must be between 01 and 38.`,
    };
  }

  if (!gstinRegex.test(cleanGstin)) {
    return {
      isValid: false,
      stateCode,
      stateName,
      panNumber,
      entityType,
      formattedGstin: cleanGstin,
      errorMessage: 'Invalid GSTIN structure or PAN format',
    };
  }

  return {
    isValid: true,
    stateCode,
    stateName,
    panNumber,
    entityType,
    formattedGstin: cleanGstin,
  };
}

export function openGSTPortalVerification(gstin: string) {
  if (!gstin) return;
  const clean = gstin.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const portalUrl = `https://services.gst.gov.in/services/searchtp`;
  window.open(portalUrl, '_blank');
}

export { getWhatsAppDirectLink, normalizePhoneNumber, formatPhoneDisplay } from './phoneUtils';

