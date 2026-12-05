import { useState, useEffect } from 'react';

export type PaperSize = 'A4' | 'A5';
export type InvoicePrintTemplate = 'compact' | 'detailed' | 'professional';

export const GLOBAL_PRINT_PAPER_SIZE_KEY = 'jpack_global_default_paper_size';
export const GLOBAL_THERMAL_RECEIPT_MODE_KEY = 'jpack_global_thermal_receipt_mode';
export const GLOBAL_PRINT_COMPANY_LOGO_KEY = 'jpack_print_company_logo_enabled';
export const GLOBAL_PRINT_BANK_DETAILS_KEY = 'jpack_print_bank_details_enabled';
export const GLOBAL_BANK_DETAILS_KEY = 'jpack_company_bank_details';
export const GLOBAL_PRINT_TEMPLATE_KEY = 'jpack_print_template_style';

export interface CompanyBankDetails {
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  branchName: string;
  accountHolderName: string;
  upiId: string;
}

export const DEFAULT_BANK_DETAILS: CompanyBankDetails = {
  bankName: '',
  accountNumber: '',
  ifscCode: '',
  branchName: '',
  accountHolderName: 'Jainam ERP',
  upiId: '',
};

export function getGlobalDefaultPaperSize(): PaperSize {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem(GLOBAL_PRINT_PAPER_SIZE_KEY);
    if (saved === 'A4' || saved === 'A5') {
      return saved;
    }
  }
  return 'A4';
}

export function getGlobalPrintTemplate(): InvoicePrintTemplate {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem(GLOBAL_PRINT_TEMPLATE_KEY);
    if (saved === 'compact' || saved === 'detailed' || saved === 'professional') {
      return saved;
    }
  }
  return 'professional';
}

export function getGlobalThermalReceiptMode(): boolean {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem(GLOBAL_THERMAL_RECEIPT_MODE_KEY);
    return saved === 'true';
  }
  return false;
}

export function getGlobalPrintCompanyLogo(): boolean {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem(GLOBAL_PRINT_COMPANY_LOGO_KEY);
    if (saved !== null) {
      return saved === 'true';
    }
  }
  return true; // default: true
}

export function getGlobalPrintBankDetails(): boolean {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem(GLOBAL_PRINT_BANK_DETAILS_KEY);
    if (saved !== null) {
      return saved === 'true';
    }
  }
  return true; // default: true
}

export function getGlobalBankDetails(): CompanyBankDetails {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem(GLOBAL_BANK_DETAILS_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return { ...DEFAULT_BANK_DETAILS, ...parsed };
      } catch (e) {}
    }
  }
  return DEFAULT_BANK_DETAILS;
}

export function usePrintSettings() {
  const [defaultPaperSize, setDefaultPaperSizeState] = useState<PaperSize>(() => {
    return getGlobalDefaultPaperSize();
  });

  const [printTemplate, setPrintTemplateState] = useState<InvoicePrintTemplate>(() => {
    return getGlobalPrintTemplate();
  });

  const [thermalReceiptMode, setThermalReceiptModeState] = useState<boolean>(() => {
    return getGlobalThermalReceiptMode();
  });

  const [printCompanyLogo, setPrintCompanyLogoState] = useState<boolean>(() => {
    return getGlobalPrintCompanyLogo();
  });

  const [includeBankDetails, setIncludeBankDetailsState] = useState<boolean>(() => {
    return getGlobalPrintBankDetails();
  });

  const [bankDetails, setBankDetailsState] = useState<CompanyBankDetails>(() => {
    return getGlobalBankDetails();
  });

  const setPrintTemplate = (template: InvoicePrintTemplate) => {
    setPrintTemplateState(template);
    if (typeof window !== 'undefined') {
      localStorage.setItem(GLOBAL_PRINT_TEMPLATE_KEY, template);
      window.dispatchEvent(new Event('storage'));
      window.dispatchEvent(new CustomEvent('print-settings-changed', {
        detail: {
          paperSize: defaultPaperSize,
          printTemplate: template,
          thermalMode: thermalReceiptMode,
          printCompanyLogo,
          includeBankDetails,
          bankDetails,
        }
      }));
    }
  };

  const setDefaultPaperSize = (size: PaperSize) => {
    setDefaultPaperSizeState(size);
    if (typeof window !== 'undefined') {
      localStorage.setItem(GLOBAL_PRINT_PAPER_SIZE_KEY, size);
      window.dispatchEvent(new Event('storage'));
      window.dispatchEvent(new CustomEvent('print-settings-changed', {
        detail: {
          paperSize: size,
          thermalMode: thermalReceiptMode,
          printCompanyLogo,
          includeBankDetails,
        }
      }));
    }
  };

  const setThermalReceiptMode = (enabled: boolean) => {
    setThermalReceiptModeState(enabled);
    if (typeof window !== 'undefined') {
      localStorage.setItem(GLOBAL_THERMAL_RECEIPT_MODE_KEY, enabled ? 'true' : 'false');
      window.dispatchEvent(new Event('storage'));
      window.dispatchEvent(new CustomEvent('print-settings-changed', {
        detail: {
          paperSize: defaultPaperSize,
          thermalMode: enabled,
          printCompanyLogo,
          includeBankDetails,
        }
      }));
    }
  };

  const setPrintCompanyLogo = (enabled: boolean) => {
    setPrintCompanyLogoState(enabled);
    if (typeof window !== 'undefined') {
      localStorage.setItem(GLOBAL_PRINT_COMPANY_LOGO_KEY, enabled ? 'true' : 'false');
      window.dispatchEvent(new Event('storage'));
      window.dispatchEvent(new CustomEvent('print-settings-changed', {
        detail: {
          paperSize: defaultPaperSize,
          thermalMode: thermalReceiptMode,
          printCompanyLogo: enabled,
          includeBankDetails,
        }
      }));
    }
  };

  const setIncludeBankDetails = (enabled: boolean) => {
    setIncludeBankDetailsState(enabled);
    if (typeof window !== 'undefined') {
      localStorage.setItem(GLOBAL_PRINT_BANK_DETAILS_KEY, enabled ? 'true' : 'false');
      window.dispatchEvent(new Event('storage'));
      window.dispatchEvent(new CustomEvent('print-settings-changed', {
        detail: {
          paperSize: defaultPaperSize,
          thermalMode: thermalReceiptMode,
          printCompanyLogo,
          includeBankDetails: enabled,
        }
      }));
    }
  };

  const setBankDetails = (details: CompanyBankDetails) => {
    setBankDetailsState(details);
    if (typeof window !== 'undefined') {
      localStorage.setItem(GLOBAL_BANK_DETAILS_KEY, JSON.stringify(details));
      window.dispatchEvent(new Event('storage'));
      window.dispatchEvent(new CustomEvent('print-settings-changed', {
        detail: {
          paperSize: defaultPaperSize,
          thermalMode: thermalReceiptMode,
          printCompanyLogo,
          includeBankDetails,
          bankDetails: details,
        }
      }));
    }
  };

  useEffect(() => {
    const handleStorage = () => {
      setDefaultPaperSizeState(getGlobalDefaultPaperSize());
      setPrintTemplateState(getGlobalPrintTemplate());
      setThermalReceiptModeState(getGlobalThermalReceiptMode());
      setPrintCompanyLogoState(getGlobalPrintCompanyLogo());
      setIncludeBankDetailsState(getGlobalPrintBankDetails());
      setBankDetailsState(getGlobalBankDetails());
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('print-settings-changed', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('print-settings-changed', handleStorage);
    };
  }, []);

  return {
    paperSize: defaultPaperSize,
    setPaperSize: setDefaultPaperSize,
    defaultPaperSize,
    setDefaultPaperSize,
    printTemplate,
    setPrintTemplate,
    thermalReceiptMode,
    setThermalReceiptMode,
    isThermalReceipt: thermalReceiptMode,
    printCompanyLogo,
    setPrintCompanyLogo,
    includeBankDetails,
    setIncludeBankDetails,
    bankDetails,
    setBankDetails,
  };
}

