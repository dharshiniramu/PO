import React, { useState, useEffect } from "react";
import "./index.css";
import { apiService } from "./services/apiService";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { Country, State, City } from "country-state-city";
const CIN = "U72200TZ2011PTC017012";

const generateOrderNumber = () => {
  // Get the current counter from localStorage or start from 1
  const counter = parseInt(localStorage.getItem('poCounter') || '1');
  
  // Generate the PO number with VIS25 prefix and 3-digit counter starting from 001
  const poNumber = `VIS25${counter.toString().padStart(3, '0')}`;
  
  // Increment the counter for next time
  localStorage.setItem('poCounter', (counter + 1).toString());
  
  return poNumber;
};
const formatDateToLong = (dateStr) => {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
};

// Function to format address for display, keeping state names and common phrases together
const formatAddressForDisplay = (address) => {
  if (!address) return '';
  
  // Common state names and phrases that should not be split
  const keepTogether = [
    'Tamil Nadu', 'West Bengal', 'Andhra Pradesh', 'Arunachal Pradesh', 
    'Himachal Pradesh', 'Jammu and Kashmir', 'Madhya Pradesh', 'Uttar Pradesh',
    'New York', 'New Jersey', 'North Carolina', 'South Carolina', 'North Dakota',
    'South Dakota', 'West Virginia', 'Rhode Island', 'New Hampshire',
    'New Mexico', 'New England', 'United States', 'United Kingdom'
  ];
  
  // Replace common phrases with placeholders to prevent splitting
  let processedAddress = address;
  const placeholders = {};
  keepTogether.forEach((phrase, index) => {
    const regex = new RegExp(phrase.replace(/\s+/g, '\\s+'), 'gi');
    if (regex.test(processedAddress)) {
      const placeholder = `__PLACEHOLDER_${index}__`;
      placeholders[placeholder] = phrase;
      processedAddress = processedAddress.replace(regex, placeholder);
    }
  });
  
  // Split by comma
  const parts = processedAddress.split(',').map(part => part.trim()).filter(part => part.length > 0);
  
  // Restore placeholders
  const restoredParts = parts.map(part => {
    for (const [placeholder, phrase] of Object.entries(placeholders)) {
      if (part.includes(placeholder)) {
        return part.replace(placeholder, phrase);
      }
    }
    return part;
  });
  
  // Format with proper line breaks
  // Group related parts: street parts together, then city/state/zip together
  const result = [];
  let currentLine = [];
  
  for (let i = 0; i < restoredParts.length; i++) {
    const part = restoredParts[i];
    const nextPart = restoredParts[i + 1];
    
    // Check if this part contains a state name or country
    const isStateOrCountry = keepTogether.some(phrase => 
      part.toLowerCase().includes(phrase.toLowerCase())
    ) || /\b(India|USA|United States|Germany|UK|United Kingdom)\b/i.test(part);
    
    // Check if next part is a zip code (numbers only)
    const nextIsZip = nextPart && /^\d{4,6}$/.test(nextPart.trim());
    
    currentLine.push(part);
    
    // Add line break after:
    // 1. State name (before zip/country)
    // 2. City (if next is state)
    // 3. Every 2-3 parts for readability
    if (isStateOrCountry || nextIsZip || (i > 0 && (i + 1) % 3 === 0)) {
      result.push(currentLine.join(', '));
      currentLine = [];
    }
  }
  
  // Add remaining parts
  if (currentLine.length > 0) {
    result.push(currentLine.join(', '));
  }
  
  // If no line breaks were added, add some smart breaks
  if (result.length === 1 && restoredParts.length > 3) {
    const midPoint = Math.ceil(restoredParts.length / 2);
    result[0] = restoredParts.slice(0, midPoint).join(', ');
    result.push(restoredParts.slice(midPoint).join(', '));
  }
  
  return result.map((line, index) => (
    <React.Fragment key={index}>
      {line}
      {index < result.length - 1 && <br />}
    </React.Fragment>
  ));
};

function App() {
  const [items, setItems] = useState([
    { name: "", description: "", quantity: "", price: "", hsnSac: "", tax: "" },
  ]);
  const [issueDate, setIssueDate] = useState("2025-07-04");
  const [dateTime, setDateTime] = useState("");
  const [reference, setReference] = useState("");
  const [orderNumber, setOrderNumber] = useState(generateOrderNumber());
  const [billToErrors, setBillToErrors] = useState({});
  const [shipToErrors, setShipToErrors] = useState({});
const [reqErrors, setReqErrors] = useState({});
const [selectedCurrency, setSelectedCurrency] = useState(""); // default empty means "no currency selected"
const [projectName, setProjectName] = useState("");
const [showGeneratedPO, setShowGeneratedPO] = useState(false);
const [notes, setNotes] = useState(`1. Check Appendix A shows purchase agreement & Product spec
2. Send order confirmation and confirm your ability to deliver within timeline
3. After completion of project please send two copies of your invoice.
4. Enter this order in accordance with the prices, terms, delivery method, and specifications listed.
5. Please notify us immediately if you are unable to ship as specified.
6. Send all correspondence to:
   Name: Magesh Kumar
   Phone: 9585888855
   Email: info@vistaes.com`);
const [isEditingNotes, setIsEditingNotes] = useState(false);
const [showNoItemsPopup, setShowNoItemsPopup] = useState(false);
const [showLocationModal, setShowLocationModal] = useState(false);
const [selectedLocation, setSelectedLocation] = useState(null);
const [selectedOfficeLocation, setSelectedOfficeLocation] = useState(null);
const [currentPage, setCurrentPage] = useState('po-form'); // 'po-form' or 'dashboard'
const [dashboardData, setDashboardData] = useState([]);
const [isLoading, setIsLoading] = useState(false);
const [error, setError] = useState(null);

  const [showBillToForm, setShowBillToForm] = useState(false);
  const [customer, setCustomer] = useState(null);
  const [customerFormData, setCustomerFormData] = useState({
  name: "",
  company: "",
  street: "",
  apartment: "",
  city: "",
  zip: "",
  country: "India",
  countryIsoCode: "IN",
  province: "",
  provinceIsoCode: "",
  phone: "",
  pan: "",
  gstin: ""
});

// State for country-state-city data
const [countries, setCountries] = useState([]);
const [billToStates, setBillToStates] = useState([]);
const [billToCities, setBillToCities] = useState([]);
const [shipToStates, setShipToStates] = useState([]);
const [shipToCities, setShipToCities] = useState([]);

// Country code mapping (using ISO codes)
const countryCodes = {
  "IN": "+91",  // India
  "US": "+1",   // USA
  "DE": "+49",  // Germany
  "GB": "+44"   // UK
};

// Load countries on component mount
useEffect(() => {
  const allCountries = Country.getAllCountries();
  setCountries(allCountries);
  
  // Set default country (India) states
  const indiaStates = State.getStatesOfCountry("IN");
  setBillToStates(indiaStates);
  setShipToStates(indiaStates);
}, []);

// Office locations from the images
const officeLocations = [
  {
    id: "usa-head-office",
    name: "USA Head Office",
    company: "VISTA Engineering Solutions Inc",
    address: "1999 S, Bascom Ave, Ste 700 Campbell, California, USA 95008USA"
  },
  {
    id: "usa-regional-office",
    name: "Regional office",
    company: "VISTA Engineering Solutions Inc", 
    address: "41 Hutchins Drive, Building 3, PMB# 9206 Portland, Maine, USA 04102"
  },
  {
    id: "germany-office-1",
    name: "Germany Office 1",
    company: "VISTA Engineering Solutions Inc",
    address: "Wolframstr. 24, 70191 Stuttgart, GERMANY"
  },
  {
    id: "germany-office-2", 
    name: "Germany Office 2",
    company: "VISTA Engineering Solutions Inc",
    address: "Friedrichstrasse 15 Stuttgart | GERMANY"
  },
  {
    id: "india-odc-office",
    name: "India ODC Office",
    company: "VISTA Engg Solutions Private Limited",
    address: "Indialand Tech Park, CHIL-SEZ Campus Coimbatore, Tamil Nadu, India 641035"
  },
  {
    id: "india-sales-office",
    name: "India Sales Office", 
    company: "VISTA Engg Solutions Private Limited",
    address: "#677, 1st Floor, Suite No. 75527th Maine, 13th CrossHSR Layout, Sector 1 Bangalore, Karnataka, India 560102"
  },
  {
    id: "india-registered-office",
    name: "India Registered Office",
    company: "VISTA Engg Solutions Private Limited",
    address: "10A, Andal Nagar, II Street, Lakshmipuram, Peelamedu, Coimbatore, Tamil Nadu, 641004"
  }
  
];

// Country, State, and City data structure
const locationData = {
  "India": {
    "Tamil Nadu": ["Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem"],
    "Karnataka": ["Bangalore", "Mysore", "Hubli", "Mangalore", "Belgaum"],
    "Maharashtra": ["Mumbai", "Pune", "Nagpur", "Nashik", "Aurangabad"],
    "Delhi": ["New Delhi", "Central Delhi", "East Delhi", "North Delhi", "South Delhi"],
    "Gujarat": ["Ahmedabad", "Surat", "Vadodara", "Rajkot", "Bhavnagar"],
    "West Bengal": ["Kolkata", "Howrah", "Durgapur", "Asansol", "Siliguri"]
  },
  "USA": {
    "California": ["Los Angeles", "San Francisco", "San Diego", "San Jose", "Fresno"],
    "Texas": ["Houston", "Dallas", "Austin", "San Antonio", "Fort Worth"],
    "New York": ["New York City", "Buffalo", "Rochester", "Yonkers", "Syracuse"],
    "Florida": ["Miami", "Tampa", "Orlando", "Jacksonville", "St. Petersburg"],
    "Illinois": ["Chicago", "Aurora", "Rockford", "Joliet", "Naperville"]
  },
  "Germany": {
    "Bavaria": ["Munich", "Nuremberg", "Augsburg", "Würzburg", "Regensburg"],
    "North Rhine-Westphalia": ["Cologne", "Düsseldorf", "Dortmund", "Essen", "Duisburg"],
    "Baden-Württemberg": ["Stuttgart", "Mannheim", "Karlsruhe", "Freiburg", "Heidelberg"],
    "Hesse": ["Frankfurt", "Wiesbaden", "Kassel", "Darmstadt", "Offenbach"],
    "Saxony": ["Dresden", "Leipzig", "Chemnitz", "Zwickau", "Plauen"]
  },
  "UK": {
    "England": ["London", "Birmingham", "Manchester", "Liverpool", "Leeds"],
    "Scotland": ["Edinburgh", "Glasgow", "Aberdeen", "Dundee", "Stirling"],
    "Wales": ["Cardiff", "Swansea", "Newport", "Wrexham", "Barry"],
    "Northern Ireland": ["Belfast", "Derry", "Lisburn", "Newry", "Armagh"]
  }
};

// Country to Currency mapping
const countryCurrencyMap = {
  "India": "₹",
  "USA": "$",
  "Germany": "€",
  "UK": "€"
};
const [showShipToForm, setShowShipToForm] = useState(false);
const [shipTo, setShipTo] = useState(null);
const [shipToFormData, setShipToFormData] = useState({
  name: "",
  company: "",
  street: "",
  apartment: "",
  city: "",
  zip: "",
  country: "India",
  countryIsoCode: "IN",
  province: "",
  provinceIsoCode: "",
  phone: ""
});



  const [showReqForm, setShowReqForm] = useState(false);
const [requisitioner, setRequisitioner] = useState(null);
const [reqFormData, setReqFormData] = useState({
  name: "",
  shippedVia: "",
  fob: "",
  terms: ""
});


 

  const addItem = () => {
    setItems([
      ...items,
      { name: "", description: "", quantity: "", price: "", hsnSac: "", tax: "" },
    ]);
  };
  


  const updateItem = (index, field, value) => {
    const updated = [...items];
    updated[index][field] = value;
    setItems(updated);
  };

  // Helper function to get country code from country name or ISO code
  const getCountryCode = (countryNameOrIso) => {
    // If it's already an ISO code (2 letters), return it
    if (countryNameOrIso && countryNameOrIso.length === 2) {
      return countryCodes[countryNameOrIso] || "";
    }
    // Otherwise, try to find by name
    const country = countries.find(c => c.name === countryNameOrIso);
    return country ? countryCodes[country.isoCode] || "" : "";
  };

  const calculateSubtotal = (item) => {
    const qty = Number(item.quantity) || 0;
    const price = Number(item.price) || 0;
    return qty * price;
  };

  const calculateTotal = (item) => {
    const qty = Number(item.quantity) || 0;
    const price = Number(item.price) || 0;
    const tax = Number(item.tax) || 0;
    const subtotal = qty * price;
    return subtotal + (subtotal * tax) / 100;
  };

  const totalAmount = items.reduce((acc, item) => acc + calculateTotal(item), 0);
  // Dynamic validation functions for Bill To form
const validateBillToField = (field, value) => {
  const errors = { ...billToErrors };
  
  switch (field) {
    case 'name':
      if (!value.trim()) {
        errors.name = "Client name is required";
      } else {
        delete errors.name;
      }
      break;
    case 'company':
      if (!value.trim()) {
        errors.company = "Company name is required";
      } else {
        delete errors.company;
      }
      break;
    case 'street':
      if (!value.trim()) {
        errors.street = "Street is required";
      } else {
        delete errors.street;
      }
      break;
    case 'city':
      if (!value.trim()) {
        errors.city = "City is required";
      } else {
        delete errors.city;
      }
      break;
    case 'province':
      if (!value.trim()) {
        errors.province = "State/Province is required";
      } else {
        delete errors.province;
      }
      break;
    case 'zip':
      if (!value.trim()) {
        errors.zip = "ZIP Code is required";
      } else if (!/^\d+$/.test(value.trim())) {
        errors.zip = "ZIP Code must contain only numbers";
      } else {
        delete errors.zip;
      }
      break;
    case 'phone':
      if (!value.trim()) {
        errors.phone = "Phone number is required";
      } else if (!/^[0-9]{10}$/.test(value.trim())) {
        errors.phone = "Invalid phone number";
      } else {
        delete errors.phone;
      }
      break;
    case 'pan':
      if (!value.trim()) {
        errors.pan = "PAN is required";
      } else if (!/[A-Z]{5}[0-9]{4}[A-Z]{1}/.test(value.trim())) {
        errors.pan = "Invalid PAN format";
      } else {
        delete errors.pan;
      }
      break;
    case 'gstin':
      if (!value.trim()) {
        errors.gstin = "GSTIN is required";
      } else if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(value.trim())) {
        errors.gstin = "Invalid GSTIN";
      } else {
        delete errors.gstin;
      }
      break;
  }
  
  setBillToErrors(errors);
};

const validateCustomerForm = () => {
  const errors = {};

  if (!customerFormData.name.trim()) errors.name = "Client name is required";
  if (!customerFormData.company.trim()) errors.company = "Company name is required";
  if (!customerFormData.street.trim()) errors.street = "Street is required";
  if (!customerFormData.city.trim()) errors.city = "City is required";
  if (!customerFormData.province.trim()) errors.province = "State/Province is required";
  if (!customerFormData.zip.trim()) {
    errors.zip = "ZIP Code is required";
  } else if (!/^\d+$/.test(customerFormData.zip.trim())) {
    errors.zip = "ZIP Code must contain only numbers";
  }

  if (!customerFormData.phone.trim()) {
    errors.phone = "Phone number is required";
  } else if (!/^[0-9]{10}$/.test(customerFormData.phone.trim())) {
    errors.phone = "Invalid phone number";
  }

  if (!customerFormData.pan.trim()) {
    errors.pan = "PAN is required";
  } else if (!/[A-Z]{5}[0-9]{4}[A-Z]{1}/.test(customerFormData.pan.trim())) {
    errors.pan = "Invalid PAN format";
  }

  if (!customerFormData.gstin.trim()) {
    errors.gstin = "GSTIN is required";
  } else if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(customerFormData.gstin.trim())) {
    errors.gstin = "Invalid GSTIN";
  }

  setBillToErrors(errors);
  return Object.keys(errors).length === 0;
};

// Dynamic validation functions for Ship To form
const validateShipToField = (field, value) => {
  const errors = { ...shipToErrors };
  
  switch (field) {
    case 'name':
      if (!value.trim()) {
        errors.name = "Client name is required";
      } else {
        delete errors.name;
      }
      break;
    case 'company':
      if (!value.trim()) {
        errors.company = "Company name is required";
      } else {
        delete errors.company;
      }
      break;
    case 'street':
      if (!value.trim()) {
        errors.street = "Street is required";
      } else {
        delete errors.street;
      }
      break;
    case 'city':
      if (!value.trim()) {
        errors.city = "City is required";
      } else {
        delete errors.city;
      }
      break;
    case 'province':
      if (!value.trim()) {
        errors.province = "State/Province is required";
      } else {
        delete errors.province;
      }
      break;
    case 'zip':
      if (!value.trim()) {
        errors.zip = "ZIP Code is required";
      } else if (!/^\d+$/.test(value.trim())) {
        errors.zip = "ZIP Code must contain only numbers";
      } else {
        delete errors.zip;
      }
      break;
    case 'phone':
      if (!value.trim()) {
        errors.phone = "Phone number is required";
      } else if (!/^[0-9]{10}$/.test(value.trim())) {
        errors.phone = "Invalid phone number";
      } else {
        delete errors.phone;
      }
      break;
  }
  
  setShipToErrors(errors);
};

const validateShipToForm = () => {
  const errors = {};
  if (!shipToFormData.name.trim()) errors.name = "Client name is required";
  if (!shipToFormData.company.trim()) errors.company = "Company name is required";
  if (!shipToFormData.street.trim()) errors.street = "Street is required";
  if (!shipToFormData.city.trim()) errors.city = "City is required";
  if (!shipToFormData.province.trim()) errors.province = "State/Province is required";
  if (!shipToFormData.zip.trim()) {
    errors.zip = "ZIP Code is required";
  } else if (!/^\d+$/.test(shipToFormData.zip.trim())) {
    errors.zip = "ZIP Code must contain only numbers";
  }
  if (!shipToFormData.phone.trim()) {
    errors.phone = "Phone number is required";
  } else if (!/^[0-9]{10}$/.test(shipToFormData.phone.trim())) {
    errors.phone = "Invalid phone number";
  }
  setShipToErrors(errors);
  return Object.keys(errors).length === 0;
};
const validateReqForm = () => {
  const errors = {};
  const alphabetOnlyRegex = /^[A-Za-z\s]+$/;

  if (!reqFormData.name.trim()) {
    errors.name = "Name is required";
  } else if (!alphabetOnlyRegex.test(reqFormData.name.trim())) {
    errors.name = "Name must contain only alphabets";
  }

  if (!reqFormData.shippedVia.trim()) {
    errors.shippedVia = "Shipped Via is required";
  } else if (!alphabetOnlyRegex.test(reqFormData.shippedVia.trim())) {
    errors.shippedVia = "Shipped Via must contain only alphabets";
  }

  if (!reqFormData.fob.trim()) {
    errors.fob = "F.O.B is required";
  } else if (!alphabetOnlyRegex.test(reqFormData.fob.trim())) {
    errors.fob = "F.O.B must contain only alphabets";
  }

  if (!reqFormData.terms.trim()) {
    errors.terms = "Terms are required";
  }

  setReqErrors(errors);
  return Object.keys(errors).length === 0;
};


// At the top of your component or before the return
const COMPANY_STATE = "Tamil Nadu";
const normalizeState = (state) => (state || "").trim().toLowerCase().replace(/\s+/g, "");
const calculateTaxBreakdown = () => {
  let subtotal = 0;
  let cgst = 0;
  let sgst = 0;
  let igst = 0;

  items.forEach(item => {
    const qty = Number(item.quantity) || 0;
    const price = Number(item.price) || 0;
    const tax = Number(item.tax) || 0;
    const itemTotal = qty * price;
    subtotal += itemTotal;
    const taxAmount = (itemTotal * tax) / 100;

    // Use CGST/SGST if Bill To and Ship To provinces are the same, otherwise IGST
    if (
      customer?.country === shipTo?.country &&
      normalizeState(customer?.province) === normalizeState(shipTo?.province)
    ) {
      cgst += taxAmount / 2;
      sgst += taxAmount / 2;
    } else {
      igst += taxAmount;
    }
  });
    

  return {
    subtotal,
    cgst,
    sgst,
    igst,
    total: subtotal + cgst + sgst + igst
  };
};
const { subtotal, cgst, sgst, igst, total } = calculateTaxBreakdown();

// Function to load dashboard data
const loadDashboardData = async () => {
  setIsLoading(true);
  setError(null);
  try {
    const result = await apiService.getAllPODetails();
    if (result.success) {
      setDashboardData(result.data);
    } else {
      setError('Failed to load dashboard data');
    }
  } catch (err) {
    setError('Error connecting to database. Please make sure the server is running.');
    console.error('Error loading dashboard data:', err);
  } finally {
    setIsLoading(false);
  }
};

// Function to handle office location selection and auto-populate form fields
const handleOfficeLocationSelect = (location) => {
  setSelectedOfficeLocation(location);
  
  // Auto-populate Ship To form with selected office location
  let address = location.address;
  
  // Normalize separators - handle both comma and pipe separators
  address = address.replace(/\s*\|\s*/g, ', ');
  
  // Split by comma, but preserve spaces after commas
  const addressParts = address.split(',').map(part => part.trim()).filter(part => part.length > 0);
  
  // Determine country and ISO code based on location
  let country = 'India';
  let countryIsoCode = 'IN';
  let province = '';
  let provinceIsoCode = '';
  let street = '';
  let city = '';
  let zip = '';
  
  // Extract zip code (usually 5-6 digits, may have country prefix/suffix)
  const zipRegex = /\b(\d{4,6})\b/;
  const zipMatch = address.match(zipRegex);
  if (zipMatch) {
    zip = zipMatch[1];
  }
  
  if (location.id.includes('usa')) {
    countryIsoCode = 'US';
    const usCountry = countries.find(c => c.isoCode === 'US');
    country = usCountry ? usCountry.name : 'United States';
    
    // USA format examples:
    // "1999 S, Bascom Ave, Ste 700 Campbell, California, USA 95008USA"
    // "41 Hutchins Drive, Building 3, PMB# 9206 Portland, Maine, USA 04102"
    
    // Find state name (California, Maine, etc.)
    const usStates = State.getStatesOfCountry('US');
    let foundState = null;
    for (const part of addressParts) {
      foundState = usStates.find(s => 
        part.includes(s.name) || s.name.includes(part.split(' ')[0])
      );
      if (foundState) {
        province = foundState.name;
        provinceIsoCode = foundState.isoCode;
        break;
      }
    }
    
    // Find city (usually before state)
    const stateIndex = addressParts.findIndex(part => 
      usStates.some(s => part.includes(s.name) || s.name.includes(part.split(' ')[0]))
    );
    if (stateIndex > 0) {
      city = addressParts[stateIndex - 1].replace(/\d+$/, '').trim(); // Remove trailing numbers
    }
    
    // Street is everything before city
    const cityIndex = addressParts.findIndex(part => part === city || city.includes(part));
    if (cityIndex > 0) {
      street = addressParts.slice(0, cityIndex).join(', ');
    } else {
      // Fallback: everything except last 2-3 parts
      street = addressParts.slice(0, Math.max(0, addressParts.length - 3)).join(', ');
    }
    
  } else if (location.id.includes('germany')) {
    countryIsoCode = 'DE';
    const deCountry = countries.find(c => c.isoCode === 'DE');
    country = deCountry ? deCountry.name : 'Germany';
    
    // Germany format examples:
    // "Wolframstr. 24, 70191 Stuttgart, GERMANY"
    // "Friedrichstrasse 15 Stuttgart | GERMANY"
    
    const deStates = State.getStatesOfCountry('DE');
    
    // Find zip (German zip is 5 digits, usually embedded)
    if (!zip && zipMatch) {
      zip = zipMatch[1];
    }
    
    // Find city (Stuttgart, etc.)
    const deCities = City.getAllCities();
    for (const part of addressParts) {
      const foundCity = deCities.find(c => 
        c.countryCode === 'DE' && (part.includes(c.name) || c.name.includes(part.split(' ')[0]))
      );
      if (foundCity) {
        city = foundCity.name;
        // Find state for this city
        const foundState = deStates.find(s => s.isoCode === foundCity.stateCode);
        if (foundState) {
          province = foundState.name;
          provinceIsoCode = foundState.isoCode;
        }
        break;
      }
    }
    
    // If city not found, try to extract from address parts
    if (!city && addressParts.length >= 2) {
      // Usually format: street, zip city, country
      const cityPart = addressParts[addressParts.length - 2];
      city = cityPart.replace(/\d+\s*/, '').trim(); // Remove leading zip
    }
    
    // Street is first part(s)
    if (addressParts.length > 0) {
      street = addressParts[0];
    }
    
  } else if (location.id.includes('india')) {
    countryIsoCode = 'IN';
    const inCountry = countries.find(c => c.isoCode === 'IN');
    country = inCountry ? inCountry.name : 'India';
    
    // India format examples:
    // "Indialand Tech Park, CHIL-SEZ Campus Coimbatore, Tamil Nadu, India 641035"
    // "#677, 1st Floor, Suite No. 75527th Maine, 13th CrossHSR Layout, Sector 1 Bangalore, Karnataka, India 560102"
    // "10A, Andal Nagar, II Street, Lakshmipuram, Peelamedu, Coimbatore, Tamil Nadu, 641004"
    
    const inStates = State.getStatesOfCountry('IN');
    
    // Find state (Tamil Nadu, Karnataka, etc.)
    let foundState = null;
    for (const part of addressParts) {
      foundState = inStates.find(s => 
        part.includes(s.name) || s.name.includes(part.split(' ')[0])
      );
      if (foundState) {
        province = foundState.name;
        provinceIsoCode = foundState.isoCode;
        break;
      }
    }
    
    // Extract zip first (might be combined with "India" in last part)
    if (!zip) {
      const lastPart = addressParts[addressParts.length - 1];
      const zipInLast = lastPart.match(/\b(\d{6})\b/);
      if (zipInLast) {
        zip = zipInLast[1];
      }
      // Also check the full address string for zip
      if (!zip) {
        const zipMatch = address.match(/\b(\d{6})\b/);
        if (zipMatch) {
          zip = zipMatch[1];
        }
      }
    }
    
    // Find city (Coimbatore, Bangalore, etc.)
    // First try to find city in the city database
    const inCities = City.getCitiesOfCountry('IN');
    let foundCity = null;
    
    // Search through all address parts for city name
    for (const part of addressParts) {
      foundCity = inCities.find(c => {
        // Check if part contains city name or vice versa
        const partLower = part.toLowerCase();
        const cityLower = c.name.toLowerCase();
        const matches = partLower.includes(cityLower) || cityLower.includes(partLower.split(' ')[0].toLowerCase());
        // Also check if state matches if we have one
        const stateMatches = !foundState || c.stateCode === foundState.isoCode;
        return matches && stateMatches;
      });
      if (foundCity) {
        city = foundCity.name;
        break;
      }
    }
    
    // If city not found in database, try searching the full address string for common cities
    if (!city) {
      const commonCities = ['Coimbatore', 'Bangalore', 'Chennai', 'Mumbai', 'Delhi', 'Hyderabad', 'Pune', 'Kolkata'];
      for (const commonCity of commonCities) {
        if (address.includes(commonCity)) {
          // Try to find exact match in database
          const exactCity = inCities.find(c => 
            c.name.toLowerCase() === commonCity.toLowerCase() &&
            (!foundState || c.stateCode === foundState.isoCode)
          );
          if (exactCity) {
            city = exactCity.name;
          } else {
            city = commonCity;
          }
          break;
        }
      }
    }
    
    // Find indices of state and zip parts to exclude them from street
    let stateIndex = -1;
    let zipIndex = -1;
    
    if (foundState) {
      stateIndex = addressParts.findIndex(part => 
        part.includes(foundState.name) || foundState.name.includes(part.split(' ')[0])
      );
    }
    
    // Find zip index (check if any part contains the zip code)
    if (zip) {
      zipIndex = addressParts.findIndex(part => part.includes(zip));
    }
    
    // Street is everything before city, excluding state and zip
    // Find the index of the part containing the city
    let cityIndex = -1;
    let cityPart = null;
    if (city) {
      cityIndex = addressParts.findIndex(part => {
        const partLower = part.toLowerCase();
        const cityLower = city.toLowerCase();
        const matches = partLower.includes(cityLower) || cityLower.includes(partLower.split(' ')[0]);
        if (matches) {
          cityPart = part;
        }
        return matches;
      });
    }
    
    // Build street from parts before city, excluding state and zip parts
    const streetParts = [];
    
    if (cityIndex >= 0) {
      // Include all parts before the city part
      for (let i = 0; i < cityIndex; i++) {
        // Skip if this is the state or zip part
        if (i !== stateIndex && i !== zipIndex) {
          streetParts.push(addressParts[i]);
        }
      }
      
      // If city is embedded in a part with other text (e.g., "Sector 1 Bangalore")
      if (cityPart && cityPart !== city) {
        // Remove city name from the part, handling various positions
        let streetFromCityPart = cityPart;
        const cityLower = city.toLowerCase();
        const partLower = cityPart.toLowerCase();
        
        // Try multiple approaches to remove the city name
        // First, try with the exact city name from database
        let cityRemoved = false;
        if (partLower.includes(cityLower)) {
          streetFromCityPart = cityPart.replace(new RegExp(`\\b${city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi'), '').trim();
          cityRemoved = true;
        } else {
          // If exact match doesn't work, try to find city name variations in the part
          const commonCityVariations = {
            'bangalore': ['bangalore', 'bengaluru'],
            'bengaluru': ['bangalore', 'bengaluru'],
            'mumbai': ['mumbai', 'bombay'],
            'bombay': ['mumbai', 'bombay'],
            'chennai': ['chennai', 'madras'],
            'madras': ['chennai', 'madras'],
            'kolkata': ['kolkata', 'calcutta'],
            'calcutta': ['kolkata', 'calcutta']
          };
          
          const cityKey = cityLower;
          if (commonCityVariations[cityKey]) {
            for (const variation of commonCityVariations[cityKey]) {
              if (partLower.includes(variation)) {
                streetFromCityPart = cityPart.replace(new RegExp(`\\b${variation}\\b`, 'gi'), '').trim();
                cityRemoved = true;
                break;
              }
            }
          }
          
          // Last resort: try to find any city name in the part by checking against common cities
          if (!cityRemoved) {
            const commonCities = ['bangalore', 'bengaluru', 'mumbai', 'bombay', 'chennai', 'madras', 'kolkata', 'calcutta', 'delhi', 'hyderabad', 'pune', 'coimbatore'];
            for (const commonCity of commonCities) {
              if (partLower.includes(commonCity)) {
                streetFromCityPart = cityPart.replace(new RegExp(`\\b${commonCity}\\b`, 'gi'), '').trim();
                cityRemoved = true;
                break;
              }
            }
          }
        }
        
        // Clean up any double spaces or trailing/leading commas
        streetFromCityPart = streetFromCityPart.replace(/\s+/g, ' ').replace(/^,\s*|,\s*$/g, '').trim();
        
        // Only add if there's meaningful content left and it's not just the city name
        // Also verify that the city was actually removed
        const remainingLower = streetFromCityPart.toLowerCase();
        if (streetFromCityPart && 
            streetFromCityPart.length > 0 && 
            remainingLower !== cityLower &&
            !remainingLower.includes(cityLower) &&
            cityRemoved) {
          streetParts.push(streetFromCityPart);
        }
      }
    } else {
      // City not found, use fallback but exclude state and zip
      for (let i = 0; i < addressParts.length; i++) {
        // Skip state, zip, and parts that might contain country
        if (i !== stateIndex && i !== zipIndex) {
          // Also skip last part if it contains "India" or country name
          const partLower = addressParts[i].toLowerCase();
          if (!partLower.includes('india') && !partLower.includes(country.toLowerCase())) {
            streetParts.push(addressParts[i]);
          }
        }
      }
    }
    
    street = streetParts.join(', ').trim();
    
  } else {
    // Default fallback
    countryIsoCode = 'IN';
    const inCountry = countries.find(c => c.isoCode === 'IN');
    country = inCountry ? inCountry.name : 'India';
    if (addressParts.length >= 3) {
      zip = addressParts[addressParts.length - 1].replace(/\D/g, '') || '';
      province = addressParts[addressParts.length - 2] || '';
      city = addressParts[addressParts.length - 3] || '';
      street = addressParts.slice(0, addressParts.length - 3).join(', ') || '';
    }
  }
  
  // Load states for the selected country
  const states = State.getStatesOfCountry(countryIsoCode);
  setShipToStates(states);
  
  // If we found a province, try to find its ISO code and load cities
  if (province && states.length > 0) {
    const foundState = states.find(s => 
      s.name === province || province.includes(s.name) || s.name.includes(province.split(' ')[0])
    );
    if (foundState) {
      provinceIsoCode = foundState.isoCode;
      province = foundState.name; // Use exact name from library
      const cities = City.getCitiesOfState(countryIsoCode, foundState.isoCode);
      setShipToCities(cities);
      
      // If we found a city, try to match it exactly
      if (city && cities.length > 0) {
        const foundCity = cities.find(c => 
          c.name === city || city.includes(c.name) || c.name.includes(city.split(' ')[0])
        );
        if (foundCity) {
          city = foundCity.name; // Use exact name from library
        }
      }
    }
  } else {
    setShipToCities([]);
  }
  
  // Update form data
  setShipToFormData({
    name: location.name,
    company: location.company,
    street: street,
    apartment: '',
    city: city,
    zip: zip,
    country: country,
    countryIsoCode: countryIsoCode,
    province: province,
    provinceIsoCode: provinceIsoCode,
    phone: ''
  });
  
  // Auto-select currency based on country ISO code
  const currencyMap = {
    "IN": "₹",
    "US": "$",
    "DE": "€",
    "GB": "€"
  };
  if (currencyMap[countryIsoCode]) {
    setSelectedCurrency(currencyMap[countryIsoCode]);
  }
  
  // Auto-fill Ship To if form is open
  if (showShipToForm) {
    // Use a timeout to ensure state updates are applied
    setTimeout(() => {
      setShipTo({
        name: location.name,
        company: location.company,
        street: street,
        apartment: '',
        city: city,
        zip: zip,
        country: country,
        countryIsoCode: countryIsoCode,
        province: province,
        provinceIsoCode: provinceIsoCode,
        phone: ''
      });
    }, 100);
  }
};


// Function to save PO details to database
const savePODetailsToDB = async (s3Key = null) => {
  try {
    // Load latest data from database to get correct serial number
    const latestData = await apiService.getAllPODetails();
    const currentMaxSNo = latestData.success && latestData.data.length > 0 
      ? Math.max(...latestData.data.map(item => item.s_no || 0))
      : 0;
    
    const poData = {
      s_no: currentMaxSNo + 1, // Auto-increment serial number
      reference_no: reference,
      vendor_name: customer?.company || 'N/A',
      po_number: orderNumber,
      total_amount: total,
      currency: selectedCurrency || '₹', // Store currency at top level
      project_name: projectName || 'N/A',
      date_time: dateTime || null, // Store date and time
      s3Key: s3Key || null, // Store S3 key for PDF retrieval
      // Store complete form data for restoration
      form_data: {
        issueDate,
        dateTime,
        reference,
        orderNumber,
        selectedCurrency,
        projectName,
        notes,
        customer: customer,
        shipTo: shipTo,
        requisitioner: requisitioner,
        items: items,
        selectedOfficeLocation: selectedOfficeLocation
      }
    };

    const result = await apiService.savePODetails(poData);
    if (result.success) {
      console.log('PO details saved successfully');
      // Refresh dashboard data
      await loadDashboardData();
    } else {
      console.error('Failed to save PO details');
    }
  } catch (err) {
    console.error('Error saving PO details:', err);
  }
};

  // Function to generate PDF using html2canvas and jsPDF
  const handleGeneratePDF = async () => {
    try {
      const element = document.getElementById("po-content");
      if (!element) {
        console.error("PO content not found");
        alert("Unable to find PO content. Please try again.");
        return;
      }

      // Show loading indicator
      const loadingMsg = "Generating PDF...";
      console.log(loadingMsg);

      // Clone the element to avoid modifying the original
      const elementClone = element.cloneNode(true);
      
      // Find and remove the buttons container from the clone
      const buttonsContainers = elementClone.querySelectorAll('.flex.justify-between.items-center.mt-10');
      buttonsContainers.forEach(container => {
        container.remove();
      });

      // Temporarily add the clone to the DOM (hidden) for html2canvas
      elementClone.style.position = 'absolute';
      elementClone.style.left = '-9999px';
      elementClone.style.top = '0';
      document.body.appendChild(elementClone);

      try {
        // Get actual dimensions of the cloned element
        const elementWidth = elementClone.scrollWidth;
        const elementHeight = elementClone.scrollHeight;

        // Create canvas with appropriate scale for quality
        const canvas = await html2canvas(elementClone, {
          scale: 2, // Balance between quality and size
          useCORS: true,
          logging: false,
          backgroundColor: '#ffffff',
          width: elementWidth,
          height: elementHeight,
          windowWidth: elementWidth,
          windowHeight: elementHeight
        });

        const imgData = canvas.toDataURL('image/png');
        
          // A4 dimensions in mm
        const pdfWidth = 210; // A4 width in mm
        const pdfHeight = 297; // A4 height in mm
        
        // A4 page dimensions
        // Calculate scale to fit canvas on A4 page
        // The element is designed to be 794px wide (A4 width at 96 DPI)
        // A4 is 210mm x 297mm
        // At 96 DPI: 794px ≈ 210mm, 1123px ≈ 297mm
        
        // Get canvas pixel dimensions
        const canvasWidth = canvas.width;
        const canvasHeight = canvas.height;
        
        // Calculate the scaling ratio needed to fit on A4
        // We'll use the relationship: 794px ≈ 210mm, so 1px ≈ 0.264mm at scale 1
        // But since we used scale 1.5, the canvas is larger, so we need to scale it down proportionally
        const scaleFactor = 1.5; // Match html2canvas scale
        const basePixelToMm = 210 / 794; // Base conversion: A4 width in mm / design width in px
        
        // Account for the html2canvas scale - the canvas pixels need to be scaled down
        const effectiveWidthMm = (canvasWidth / scaleFactor) * basePixelToMm;
        const effectiveHeightMm = (canvasHeight / scaleFactor) * basePixelToMm;
        
        // Add small margins (5mm on each side)
        const margin = 5;
        const availableWidth = pdfWidth - (2 * margin);
        const availableHeight = pdfHeight - (2 * margin);
        
        // Calculate scale ratio to fit content on one page while maintaining aspect ratio
        const widthRatio = availableWidth / effectiveWidthMm;
        const heightRatio = availableHeight / effectiveHeightMm;
        const ratio = Math.min(widthRatio, heightRatio, 1); // Don't scale up, only down
        
        // Calculate final scaled dimensions in mm
        const scaledWidth = effectiveWidthMm * ratio;
        const scaledHeight = effectiveHeightMm * ratio;
        
        // Center the content on the page
        const xOffset = (pdfWidth - scaledWidth) / 2;
        const yOffset = (pdfHeight - scaledHeight) / 2;
        
        // Create PDF
        // Create PDF with better font handling (fixes text distortion)
const pdf = new jsPDF({
  orientation: 'portrait',
  unit: 'mm',
  format: 'a4',
  putOnlyUsedFonts: true,
  floatPrecision: 16
});

// Set font explicitly to ensure consistent encoding
pdf.setFont("helvetica", "normal");

        
        // Add image to PDF, scaled to fit one page
        pdf.addImage(imgData, 'PNG', xOffset, yOffset, scaledWidth, scaledHeight, undefined, 'FAST');
        
        // Get PDF as blob for S3 upload
        const pdfBlob = pdf.output('blob');
        
        // Also save the PDF locally for user convenience
        pdf.save(`PO-${orderNumber}.pdf`);
        
        // Convert blob to base64 for API (using Promise for better async handling)
        const pdfBase64 = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            try {
              const base64 = reader.result.split(',')[1]; // Remove data:application/pdf;base64, prefix
              resolve(base64);
            } catch (error) {
              reject(error);
            }
          };
          reader.onerror = reject;
          reader.readAsDataURL(pdfBlob);
        });
        
        try {
          // Upload PDF to S3 and get S3 key
          const uploadResult = await apiService.uploadPDFToS3(pdfBase64, orderNumber);
          
          console.log("Upload result:", uploadResult);
          
          if (uploadResult && uploadResult.success && uploadResult.s3Key) {
            console.log("PDF uploaded to S3 with key:", uploadResult.s3Key);
            
            // Save the S3 key to be used when saving PO details
            // savePODetailsToDB already calls loadDashboardData() internally
            await savePODetailsToDB(uploadResult.s3Key);
            
            // Small delay to ensure database is updated, then refresh dashboard
            await new Promise(resolve => setTimeout(resolve, 500));
            
            // Explicitly refresh dashboard data to ensure it's up to date
            await loadDashboardData();
            
            console.log("PDF generated and saved successfully");
          } else {
            // S3 upload failed, but still save to DB without S3 key
            const errorMsg = uploadResult?.message || uploadResult?.error || "Unknown error";
            console.error("Failed to upload PDF to S3:", errorMsg);
            console.error("Full upload result:", uploadResult);
            
            // Still save to database without S3 key
            await savePODetailsToDB(null);
            await new Promise(resolve => setTimeout(resolve, 500));
            await loadDashboardData();
            
            alert(`PDF generated successfully, but S3 upload failed: ${errorMsg}\n\nPO details have been saved to database without PDF link.`);
          }
        } catch (error) {
          console.error("Error uploading PDF to S3:", error);
          console.error("Error details:", {
            message: error.message,
            stack: error.stack,
            name: error.name
          });
          
          // Still save to database without S3 key
          try {
            await savePODetailsToDB(null);
            await new Promise(resolve => setTimeout(resolve, 500));
            await loadDashboardData();
            alert(`PDF generated successfully, but failed to upload to server: ${error.message}\n\nPO details have been saved to database without PDF link.\n\nPlease check:\n1. Server is running (npm run server)\n2. Server is accessible at http://localhost:3001\n3. Check browser console for more details`);
          } catch (dbError) {
            console.error("Error saving to database:", dbError);
            alert(`PDF generated, but failed to save:\n\nS3 Upload Error: ${error.message}\nDatabase Error: ${dbError.message}\n\nPlease check server connection.`);
          }
        }
      } finally {
        // Always remove the clone from DOM, even if there's an error
        if (document.body.contains(elementClone)) {
          document.body.removeChild(elementClone);
        }
      }
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Failed to generate PDF. Please try again.');
    }
  };

  // Function to handle PO number click
  const handlePONumberClick = async (poItem) => {
    try {
      // If S3 key exists, fetch and display PDF from S3
      if (poItem.s3Key) {
        try {
          const pdfBlob = await apiService.getPDFFromS3(poItem.s3Key);
          
          // Create a URL for the PDF blob and open it in a new tab
          const pdfUrl = URL.createObjectURL(pdfBlob);
          window.open(pdfUrl, '_blank');
          
          // Clean up the URL after a delay (optional)
          setTimeout(() => URL.revokeObjectURL(pdfUrl), 1000);
        } catch (error) {
          console.error('Error fetching PDF from S3:', error);
          alert('Failed to load PDF from S3. Loading PO data for editing instead.');
          // Fall through to load form data
        }
      }
      
      // Load PO data for editing/viewing
      if (poItem.form_data) {
        setIssueDate(poItem.form_data.issueDate || '');
        setDateTime(poItem.form_data.dateTime || poItem.date_time || '');
        setReference(poItem.form_data.reference || '');
        setOrderNumber(poItem.form_data.orderNumber || poItem.po_number);
        setSelectedCurrency(poItem.form_data.selectedCurrency || poItem.currency || '₹');
        setProjectName(poItem.form_data.projectName || poItem.project_name || '');
        setNotes(poItem.form_data.notes || '');
        setCustomer(poItem.form_data.customer || {});
        setShipTo(poItem.form_data.shipTo || {});
        setRequisitioner(poItem.form_data.requisitioner || {});
        setItems(poItem.form_data.items || []);
        setSelectedOfficeLocation(poItem.form_data.selectedOfficeLocation || '');
        setShowGeneratedPO(true);
      }
    } catch (error) {
      console.error('Error handling PO number click:', error);
      alert('An error occurred while loading the PO. Please try again.');
    }
  };

  return (
    <div className="relative">
      {/* Top Navigation Bar */}
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <img
                src="/vista-logo.jpg"
                alt="Vista Logo"
                className="h-8 w-auto mr-4"
              />
              <h1 className="text-xl font-semibold text-gray-900">
                VISTA Purchase Order System
              </h1>
            </div>
            <div className="flex items-center space-x-4">
              <button
                onClick={() => setCurrentPage('po-form')}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  currentPage === 'po-form'
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                Purchase Order Form
              </button>
              <button
                onClick={() => setCurrentPage('dashboard')}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  currentPage === 'dashboard'
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                Dashboard
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Conditional rendering based on current page */}
      {currentPage === 'dashboard' ? (
        <Dashboard 
          data={dashboardData} 
          isLoading={isLoading} 
          error={error}
          onLoadData={loadDashboardData}
          onPONumberClick={handlePONumberClick}
        />
      ) : (
        <>
          {showBillToForm && (
        <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
          <div className="bg-white p-8 rounded shadow-lg w-full max-w-3xl relative">
            <h2 className="text-xl font-bold mb-4">Enter customer details</h2>
            <button
              className="absolute top-4 right-4 text-gray-500 text-xl"
              onClick={() => setShowBillToForm(false)}
            >
              &times;
            </button>
            <div className="grid grid-cols-2 gap-4">
              <div>
  <label>Client name </label>
  <input className="border p-2 w-full rounded focus:outline-none focus:ring-0"
    value={customerFormData.name}
    onChange={(e) => {
      setCustomerFormData({ ...customerFormData, name: e.target.value });
      validateBillToField('name', e.target.value);
    }}
  />
  {billToErrors.name && <p className="text-sm text-red-500 mt-1">{billToErrors.name}</p>}
</div>

<div>
  <label>Company name</label>
  <input className="border p-2 w-full rounded focus:outline-none focus:ring-0"
    value={customerFormData.company}
    onChange={(e) => {
      setCustomerFormData({ ...customerFormData, company: e.target.value });
      validateBillToField('company', e.target.value);
    }}
  />
  {billToErrors.company && <p className="text-sm text-red-500 mt-1">{billToErrors.company}</p>}
</div>

<div>
  <label>Street & Area</label>
  <input className="border p-2 w-full rounded focus:outline-none focus:ring-0"
    value={customerFormData.street}
    onChange={(e) => {
      setCustomerFormData({ ...customerFormData, street: e.target.value });
      validateBillToField('street', e.target.value);
    }}
  />
  {billToErrors.street && <p className="text-sm text-red-500 mt-1">{billToErrors.street}</p>}
</div>

<div>
  <label>Apartment, suite</label>
  <input className="border p-2 w-full rounded focus:outline-none focus:ring-0"
    value={customerFormData.apartment}
    onChange={(e) => setCustomerFormData({ ...customerFormData, apartment: e.target.value })}
  />
  {billToErrors.apartment && <p className="text-sm text-red-500 mt-1">{billToErrors.apartment}</p>}
</div>

<div>
  <label>Zip Code</label>
  <input className="border p-2 w-full rounded focus:outline-none focus:ring-0"
    value={customerFormData.zip}
    onChange={(e) => {
      setCustomerFormData({ ...customerFormData, zip: e.target.value });
      validateBillToField('zip', e.target.value);
    }}
  />
  {billToErrors.zip && <p className="text-sm text-red-500 mt-1">{billToErrors.zip}</p>}
</div>

<div>
  <label>Country</label>
  <select className="border p-2 w-full rounded focus:outline-none focus:ring-0"
    value={customerFormData.countryIsoCode || customerFormData.country}
    onChange={(e) => {
      const selectedCountry = countries.find(c => c.isoCode === e.target.value);
      if (selectedCountry) {
        const states = State.getStatesOfCountry(selectedCountry.isoCode);
        setBillToStates(states);
        setBillToCities([]);
        setCustomerFormData({ 
          ...customerFormData, 
          country: selectedCountry.name,
          countryIsoCode: selectedCountry.isoCode,
          province: "",
          provinceIsoCode: "",
          city: ""
        });
        // Auto-select currency based on country
        const currencyMap = {
          "IN": "₹",
          "US": "$",
          "DE": "€",
          "GB": "€"
        };
        if (currencyMap[selectedCountry.isoCode]) {
          setSelectedCurrency(currencyMap[selectedCountry.isoCode]);
        }
      }
    }}
  >
    <option value="">Select Country</option>
    {countries.map(country => (
      <option key={country.isoCode} value={country.isoCode}>{country.name}</option>
    ))}
  </select>
  {billToErrors.country && <p className="text-sm text-red-500 mt-1">{billToErrors.country}</p>}
</div>

<div>
  <label>State/Province</label>
  <select className="border p-2 w-full rounded focus:outline-none focus:ring-0"
    value={customerFormData.provinceIsoCode || customerFormData.province}
    onChange={(e) => {
      const selectedState = billToStates.find(s => s.isoCode === e.target.value);
      if (selectedState && customerFormData.countryIsoCode) {
        const cities = City.getCitiesOfState(customerFormData.countryIsoCode, selectedState.isoCode);
        setBillToCities(cities);
        setCustomerFormData({ 
          ...customerFormData, 
          province: selectedState.name,
          provinceIsoCode: selectedState.isoCode,
          city: ""
        });
      }
    }}
    disabled={!customerFormData.countryIsoCode || billToStates.length === 0}
  >
    <option value="">Select State/Province</option>
    {billToStates.map(state => (
      <option key={state.isoCode} value={state.isoCode}>{state.name}</option>
    ))}
  </select>
  {billToErrors.province && <p className="text-sm text-red-500 mt-1">{billToErrors.province}</p>}
</div>

<div>
  <label>City</label>
  <select className="border p-2 w-full rounded focus:outline-none focus:ring-0"
    value={customerFormData.city}
    onChange={(e) => setCustomerFormData({ ...customerFormData, city: e.target.value })}
    disabled={!customerFormData.provinceIsoCode || billToCities.length === 0}
  >
    <option value="">Select City</option>
    {billToCities.map(city => (
      <option key={city.name} value={city.name}>{city.name}</option>
    ))}
  </select>
  {billToErrors.city && <p className="text-sm text-red-500 mt-1">{billToErrors.city}</p>}
</div>

<div>
  <label>Phone Number</label>
  <div className="flex">
    <span className="border border-r-0 p-2 bg-gray-100 rounded-l text-sm">{getCountryCode(customerFormData.countryIsoCode || customerFormData.country)}</span>
    <input className="border p-2 w-full rounded-r focus:outline-none focus:ring-0"
      value={customerFormData.phone}
      onChange={(e) => {
        setCustomerFormData({ ...customerFormData, phone: e.target.value });
        validateBillToField('phone', e.target.value);
      }}
    />
  </div>
  {billToErrors.phone && <p className="text-sm text-red-500 mt-1">{billToErrors.phone}</p>}
</div>

<div>
  <label>PAN (case sensitive)</label>
  <input className="border p-2 w-full rounded focus:outline-none focus:ring-0"
    value={customerFormData.pan}
    onChange={(e) => {
      setCustomerFormData({ ...customerFormData, pan: e.target.value });
      validateBillToField('pan', e.target.value);
    }}
  />
  {billToErrors.pan && <p className="text-sm text-red-500 mt-1">{billToErrors.pan}</p>}
</div>

<div>
  <label>GSTIN (case sensitive)</label>
  <input className="border p-2 w-full rounded focus:outline-none focus:ring-0"
    value={customerFormData.gstin}
    onChange={(e) => {
      setCustomerFormData({ ...customerFormData, gstin: e.target.value });
      validateBillToField('gstin', e.target.value);
    }}
  />
  {billToErrors.gstin && <p className="text-sm text-red-500 mt-1">{billToErrors.gstin}</p>}
</div>


            </div>
            <div className="flex justify-between items-center mt-6">
  <button
    className="bg-green-600 text-white px-6 py-2 rounded hover:bg-green-700"
    onClick={() => setShowBillToForm(false)} // closes the modal
  >
    ← Back
  </button>

  <button
    className="bg-green-600 text-white px-6 py-2 rounded hover:bg-green-700"
    onClick={() => {
  if (validateCustomerForm()) {
    setCustomer(customerFormData);
    setShowBillToForm(false);
  }
}}

  >
    Add
  </button>
</div>
          </div>
        </div>
      )}

      {showShipToForm && (
  <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
    <div className="bg-white p-8 rounded shadow-lg w-full max-w-3xl relative">
      <h2 className="text-xl font-bold mb-4">Enter Ship To details</h2>
      {selectedOfficeLocation && (
        <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded">
          <p className="text-sm text-blue-700">
            <strong>Pre-filled from:</strong> {selectedOfficeLocation.name} - {selectedOfficeLocation.company}
          </p>
        </div>
      )}
      <button
        className="absolute top-4 right-4 text-gray-500 text-xl"
        onClick={() => setShowShipToForm(false)}
      >
        &times;
      </button>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label>Client name</label>
          <input
            className="border p-2 w-full rounded focus:outline-none focus:ring-0"
            value={shipToFormData.name}
            onChange={(e) => {
              setShipToFormData({ ...shipToFormData, name: e.target.value });
              validateShipToField('name', e.target.value);
            }}
          />
          {shipToErrors.name && <p className="text-sm text-red-500 mt-1">{shipToErrors.name}</p>}
        </div>

        <div>
          <label>Company name</label>
          <input
            className="border p-2 w-full rounded focus:outline-none focus:ring-0"
            value={shipToFormData.company}
            onChange={(e) => {
              setShipToFormData({ ...shipToFormData, company: e.target.value });
              validateShipToField('company', e.target.value);
            }}
          />
          {shipToErrors.company && <p className="text-sm text-red-500 mt-1">{shipToErrors.company}</p>}
        </div>

        <div>
          <label>Street & Area</label>
          <input
            className="border p-2 w-full rounded focus:outline-none focus:ring-0"
            value={shipToFormData.street}
            onChange={(e) => {
              setShipToFormData({ ...shipToFormData, street: e.target.value });
              validateShipToField('street', e.target.value);
            }}
          />
          {shipToErrors.street && <p className="text-sm text-red-500 mt-1">{shipToErrors.street}</p>}
        </div>

        <div>
          <label>Apartment, suite</label>
          <input
            className="border p-2 w-full rounded focus:outline-none focus:ring-0"
            value={shipToFormData.apartment}
            onChange={(e) => setShipToFormData({ ...shipToFormData, apartment: e.target.value })}
          />
          {shipToErrors.apartment && <p className="text-sm text-red-500 mt-1">{shipToErrors.apartment}</p>}
        </div>

        <div>
          <label>Zip Code</label>
          <input
            className="border p-2 w-full rounded focus:outline-none focus:ring-0"
            value={shipToFormData.zip}
            onChange={(e) => {
              setShipToFormData({ ...shipToFormData, zip: e.target.value });
              validateShipToField('zip', e.target.value);
            }}
          />
          {shipToErrors.zip && <p className="text-sm text-red-500 mt-1">{shipToErrors.zip}</p>}
        </div>

        <div>
          <label>Country</label>
          <select
            className="border p-2 w-full rounded focus:outline-none focus:ring-0"
            value={shipToFormData.countryIsoCode || shipToFormData.country}
            onChange={(e) => {
              const selectedCountry = countries.find(c => c.isoCode === e.target.value);
              if (selectedCountry) {
                const states = State.getStatesOfCountry(selectedCountry.isoCode);
                setShipToStates(states);
                setShipToCities([]);
                setShipToFormData({ 
                  ...shipToFormData, 
                  country: selectedCountry.name,
                  countryIsoCode: selectedCountry.isoCode,
                  province: "",
                  provinceIsoCode: "",
                  city: ""
                });
                // Auto-select currency based on country
                const currencyMap = {
                  "IN": "₹",
                  "US": "$",
                  "DE": "€",
                  "GB": "€"
                };
                if (currencyMap[selectedCountry.isoCode]) {
                  setSelectedCurrency(currencyMap[selectedCountry.isoCode]);
                }
              }
            }}
          >
            <option value="">Select Country</option>
            {countries.map(country => (
              <option key={country.isoCode} value={country.isoCode}>{country.name}</option>
            ))}
          </select>
          {shipToErrors.country && <p className="text-sm text-red-500 mt-1">{shipToErrors.country}</p>}
        </div>

        <div>
          <label>State/Province</label>
          <select
            className="border p-2 w-full rounded focus:outline-none focus:ring-0"
            value={shipToFormData.provinceIsoCode || shipToFormData.province}
            onChange={(e) => {
              const selectedState = shipToStates.find(s => s.isoCode === e.target.value);
              if (selectedState && shipToFormData.countryIsoCode) {
                const cities = City.getCitiesOfState(shipToFormData.countryIsoCode, selectedState.isoCode);
                setShipToCities(cities);
                setShipToFormData({ 
                  ...shipToFormData, 
                  province: selectedState.name,
                  provinceIsoCode: selectedState.isoCode,
                  city: ""
                });
              }
            }}
            disabled={!shipToFormData.countryIsoCode || shipToStates.length === 0}
          >
            <option value="">Select State/Province</option>
            {shipToStates.map(state => (
              <option key={state.isoCode} value={state.isoCode}>{state.name}</option>
            ))}
          </select>
          {shipToErrors.province && <p className="text-sm text-red-500 mt-1">{shipToErrors.province}</p>}
        </div>

        <div>
          <label>City</label>
          <select
            className="border p-2 w-full rounded focus:outline-none focus:ring-0"
            value={shipToFormData.city}
            onChange={(e) => setShipToFormData({ ...shipToFormData, city: e.target.value })}
            disabled={!shipToFormData.provinceIsoCode || shipToCities.length === 0}
          >
            <option value="">Select City</option>
            {shipToCities.map(city => (
              <option key={city.name} value={city.name}>{city.name}</option>
            ))}
          </select>
          {shipToErrors.city && <p className="text-sm text-red-500 mt-1">{shipToErrors.city}</p>}
        </div>
        <div>
          <label>Phone Number</label>
          <div className="flex">
            <span className="border border-r-0 p-2 bg-gray-100 rounded-l text-sm">{getCountryCode(shipToFormData.countryIsoCode || shipToFormData.country)}</span>
            <input
              className="border p-2 w-full rounded-r focus:outline-none focus:ring-0"
              value={shipToFormData.phone}
              onChange={(e) => {
                setShipToFormData({ ...shipToFormData, phone: e.target.value });
                validateShipToField('phone', e.target.value);
              }}
            />
          </div>
          {shipToErrors.phone && (
            <p className="text-sm text-red-500 mt-1">{shipToErrors.phone}</p>
          )}
        </div>
      </div>
      <div className="flex justify-between items-center mt-6">
        <button
          className="bg-green-600 text-white px-6 py-2 rounded hover:bg-green-700"
          onClick={() => setShowShipToForm(false)}
        >
          ← Back
        </button>
        <button
          className="bg-green-600 text-white px-6 py-2 rounded hover:bg-green-700"
          onClick={() => {
            if (validateShipToForm()) {
              setShipTo(shipToFormData);
              setShowShipToForm(false);
            }
          }}
        >
          Add
        </button>
      </div>
    </div>
  </div>
)}


      {showReqForm && (
  <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
    <div className="bg-white p-8 rounded shadow-lg w-full max-w-2xl relative">
      <h2 className="text-xl font-bold mb-4">Enter Requisitioner Details</h2>
      <button
        className="absolute top-4 right-4 text-gray-500 text-xl"
        onClick={() => setShowReqForm(false)}
      >
        &times;
      </button>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label>Requisitioner Name</label>
          <input
            className="border p-2 w-full rounded"
            value={reqFormData.name}
            onChange={(e) => setReqFormData({ ...reqFormData, name: e.target.value })}
          />
          {reqErrors.name && <p className="text-sm text-red-500 mt-1">{reqErrors.name}</p>}
        </div>
        <div>
          <label>Shipped Via</label>
          <input
            className="border p-2 w-full rounded"
            value={reqFormData.shippedVia}
            onChange={(e) => setReqFormData({ ...reqFormData, shippedVia: e.target.value })}
          />
          {reqErrors.shippedVia && <p className="text-sm text-red-500 mt-1">{reqErrors.shippedVia}</p>}
        </div>
        <div>
          <label>F.O.B Destination</label>
          <input
            className="border p-2 w-full rounded"
            value={reqFormData.fob}
            onChange={(e) => setReqFormData({ ...reqFormData, fob: e.target.value })}
          />
          {reqErrors.fob && <p className="text-sm text-red-500 mt-1">{reqErrors.fob}</p>}
        </div>
        <div>
          <label>Terms</label>
          <input
            className="border p-2 w-full rounded"
            value={reqFormData.terms}
            onChange={(e) => setReqFormData({ ...reqFormData, terms: e.target.value })}
          />
          {reqErrors.terms && <p className="text-sm text-red-500 mt-1">{reqErrors.terms}</p>}
        </div>
      </div>

      <div className="flex justify-between items-center mt-6">
        <button
          className="bg-green-600 text-white px-6 py-2 rounded hover:bg-green-700"
          onClick={() => setShowReqForm(false)}
        >
          ← Back
        </button>
        <button
          className="bg-green-600 text-white px-6 py-2 rounded hover:bg-green-700"
          onClick={() => {
            if (validateReqForm()) {
              setRequisitioner(reqFormData);
              setShowReqForm(false);
            }
          }}
        >
          Add
        </button>
      </div>
    </div>
  </div>
)}

{/* Location Selection Modal - REMOVED */}
{showGeneratedPO && (
  <div className="fixed inset-0 bg-black bg-opacity-50 z-50 overflow-auto px-4 py-8">
    <div
  className="bg-white pt-8 pb-6 px-6 shadow-xl w-full max-w-[794px] mx-auto rounded min-h-[calc(100vh-4rem)] flex flex-col justify-between"
  id="po-content"
  style={{
  pageBreakInside: 'avoid',
  fontSize: '13px',
  width: '794px',
  minHeight: '1123px',
  fontFamily: 'Times New Roman, serif',
  lineHeight: '1.6',
  boxSizing: 'border-box',
  wordWrap: 'break-word',
  whiteSpace: 'pre-line',
  overflowWrap: 'anywhere',
}}
>


      {/* TOP SECTION WITH LOGO AND PO INFO */}
      <div className="flex justify-between items-start mb-6">
        {/* Left Side: Logo and Address */}
        <div className="w-1/2">
          <img
            src="/vista-logo.jpg"
            alt="Vista Logo"
            className="h-32 mb-3"
          />
          <div className="text-sm text-gray-900 leading-6" style={{wordBreak: 'break-word', lineHeight: '1.5'}}>

            {selectedOfficeLocation ? (
              <>
                <p className="font-bold text-gray-900" style={{ wordSpacing: '0.2em', whiteSpace: 'pre-wrap' }}>{selectedOfficeLocation.company}</p>
                <p
  className="text-gray-900"
  style={{
    lineHeight: '1.6',
    wordSpacing: '0.1em',
    whiteSpace: 'normal',
    textAlign: 'left'
  }}
>
  {formatAddressForDisplay(selectedOfficeLocation.address)}
</p>

              </>
            ) : (
              <>
                <p className="font-bold text-gray-900" style={{ wordSpacing: '0.2em', whiteSpace: 'pre-wrap' }}>VISTA Engg Solutions Private Limited</p>
                <p className="text-gray-900">Tower A, 3rd Floor, Keeranatham Village</p>
                <p className="text-gray-900">Indialand Tech Park Pvt ltd, KGiSL Infrastructure Ltd</p>
                <p className="text-gray-900">Saravanampatti, Coimbatore</p>
                <p className="text-gray-900">PAN: AADCV6398Q</p>
                <p className="text-gray-900">GSTIN: 33AADCV6398Q2ZE</p>
              </>
            )}
          </div>
        </div>

        {/* Right Side: PO Details */}
        <div className="w-1/2 text-right" style={{ paddingTop: '2rem' }}>
          <h2 className="text-3xl font-bold text-gray-700 mb-3" style={{ lineHeight: '1.2' }}>
            PURCHASE<br />ORDER
          </h2>
          <div className="text-sm max-w-xs ml-auto text-left">
            <div className="mb-1">
              <span className="font-bold text-sm inline-block" style={{ width: '100px' }}>PO Number:</span>
              <span className="text-sm">{orderNumber}</span>
            </div>
            <div className="mb-1">
              <span className="font-bold text-sm inline-block" style={{ width: '100px' }}>Reference:</span>
              <span className="text-sm">{reference}</span>
            </div>
            <p className="text-gray-800 leading-tight text-sm mt-1" style={{wordSpacing: '0.2em'}}>
              The above PO number &amp; reference must appear on all related correspondence shipping papers and invoices
            </p>
          </div>
        </div>
      </div>


      {/* CUSTOMER & SHIPPING DETAILS */}
      <div className="grid grid-cols-2 border-2 border-gray-800 p-4 mb-6">
        {/* Bill To */}
        <div className="border-r-2 border-gray-800 pr-4">
          <div className="font-bold text-sm mb-3">To:</div>
          <div className="text-xs leading-relaxed">
            <div className="mb-1 flex">
              <span className="font-semibold w-20">Name</span>
              <span className="ml-1">{customer?.name}</span>
            </div>
            <div className="mb-1 flex">
              <span className="font-semibold w-20">Company</span>
              <span className="ml-1">{customer?.company}</span>
            </div>
            <div className="mb-1 flex">
              <span className="font-semibold w-20 flex-shrink-0">Address</span>
              <div className="ml-1 flex-1">
                <div>{[customer?.street, customer?.apartment].filter(Boolean).join(", ")}</div>
                {customer?.city && customer?.province && customer?.zip && (
                  <div>{`${customer.city}, ${customer.province} - ${customer.zip}`}</div>
                )}
              </div>
            </div>
            <div className="mb-1 flex">
              <span className="font-semibold w-20">Country</span>
              <span className="ml-1">{customer?.country}</span>
            </div>
            <div className="mb-1 flex">
              <span className="font-semibold w-20">PAN</span>
              <span className="ml-1">{customer?.pan}</span>
            </div>
            <div className="mb-1 flex">
              <span className="font-semibold w-20">GSTIN</span>
              <span className="ml-1">{customer?.gstin}</span>
            </div>
            <div className="mb-1 flex">
              <span className="font-semibold w-20">Phone</span>
              <span className="ml-1">{customer?.phone}</span>
            </div>
          </div>
        </div>
        {/* Ship To */}
        <div className="pl-4">
          <div className="font-bold text-sm mb-3">Ship To:</div>
          <div className="text-xs leading-relaxed">
            <div className="mb-1 flex">
              <span className="font-semibold w-20">Name</span>
              <span className="ml-1">{shipTo?.name}</span>
            </div>
            <div className="mb-1 flex">
              <span className="font-semibold w-20">Company</span>
              <span className="ml-1">{shipTo?.company}</span>
            </div>
            <div className="mb-1 flex">
              <span className="font-semibold w-20 flex-shrink-0">Address</span>
              <div className="ml-1 flex-1">
                <div>{[shipTo?.street, shipTo?.apartment].filter(Boolean).join(", ")}</div>
                {shipTo?.city && shipTo?.province && shipTo?.zip && (
                  <div>{`${shipTo.city}, ${shipTo.province} - ${shipTo.zip}`}</div>
                )}
              </div>
            </div>
            <div className="mb-1 flex">
              <span className="font-semibold w-20">Country</span>
              <span className="ml-1">{shipTo?.country}</span>
            </div>
            <div className="mb-1 flex">
              <span className="font-semibold w-20">Phone</span>
              <span className="ml-1">{shipTo?.phone}</span>
            </div>
          </div>
        </div>
      </div>

      {/* REQUISITIONER DETAILS */}
      {requisitioner && (
  <div className="mb-6">
    <table className="w-full text-xs border-collapse border border-black" style={{borderCollapse: 'collapse', width: '100%'}}>
      <thead>
        <tr className="bg-gray-100">
          <th className="border border-black px-3 py-2 text-center font-bold" style={{border: '1px solid black', padding: '8px 12px', textAlign: 'center', fontWeight: 'bold'}}>P.O. Date</th>
          <th className="border border-black px-3 py-2 text-center font-bold" style={{border: '1px solid black', padding: '8px 12px', textAlign: 'center', fontWeight: 'bold'}}>Requisitioner</th>
          <th className="border border-black px-3 py-2 text-center font-bold" style={{border: '1px solid black', padding: '8px 12px', textAlign: 'center', fontWeight: 'bold'}}>Shipped Via</th>
          <th className="border border-black px-3 py-2 text-center font-bold" style={{border: '1px solid black', padding: '8px 12px', textAlign: 'center', fontWeight: 'bold'}}>F.O.B. Destination</th>
          <th className="border border-black px-3 py-2 text-center font-bold" style={{border: '1px solid black', padding: '8px 12px', textAlign: 'center', fontWeight: 'bold'}}>Terms</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td className="border border-black px-3 py-2 bg-white text-center" style={{border: '1px solid black', padding: '8px 12px', backgroundColor: 'white', textAlign: 'center'}}>{formatDateToLong(issueDate)}</td>
          <td className="border border-black px-3 py-2 bg-white text-center" style={{border: '1px solid black', padding: '8px 12px', backgroundColor: 'white', textAlign: 'center'}}>{requisitioner.name}</td>
          <td className="border border-black px-3 py-2 bg-white text-center" style={{border: '1px solid black', padding: '8px 12px', backgroundColor: 'white', textAlign: 'center'}}>{requisitioner.shippedVia}</td>
          <td className="border border-black px-3 py-2 bg-white text-center" style={{border: '1px solid black', padding: '8px 12px', backgroundColor: 'white', textAlign: 'center'}}>{requisitioner.fob}</td>
          <td className="border border-black px-3 py-2 bg-white text-center" style={{border: '1px solid black', padding: '8px 12px', backgroundColor: 'white', textAlign: 'center'}}>{requisitioner.terms}</td>
        </tr>
      </tbody>
    </table>
  </div>
)}



      {/* ITEMS TABLE */}
      <div className="mb-6">
        <table className="w-full text-xs border-collapse border border-black" style={{borderCollapse: 'collapse', width: '100%'}}>
        <thead>
          <tr className="bg-gray-100">
            <th className="border border-black px-3 py-2 text-center font-bold" style={{border: '1px solid black', padding: '8px 12px', textAlign: 'center', fontWeight: 'bold', width: '8%'}}>Sl. No</th>
            <th className="border border-black px-3 py-2 text-center font-bold" style={{border: '1px solid black', padding: '8px 12px', textAlign: 'center', fontWeight: 'bold', width: '35%'}}>Item</th>
            <th className="border border-black px-3 py-2 text-center font-bold" style={{border: '1px solid black', padding: '8px 12px', textAlign: 'center', fontWeight: 'bold', width: '10%'}}>Qty</th>
            <th className="border border-black px-3 py-2 text-center font-bold" style={{border: '1px solid black', padding: '8px 12px', textAlign: 'center', fontWeight: 'bold', width: '15%'}}>Unit Price</th>
            <th className="border border-black px-3 py-2 text-center font-bold" style={{border: '1px solid black', padding: '8px 12px', textAlign: 'center', fontWeight: 'bold', width: '12%'}}>HSN/SAC</th>
            <th className="border border-black px-3 py-2 text-center font-bold" style={{border: '1px solid black', padding: '8px 12px', textAlign: 'center', fontWeight: 'bold', width: '15%'}}>Total</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, i) => (
            <tr key={i}>
              <td className="border border-black px-3 py-2 text-center bg-white" style={{border: '1px solid black', padding: '8px 12px', backgroundColor: 'white', textAlign: 'center'}}>{i + 1}</td>
              <td className="border border-black px-3 py-2 bg-white text-center" style={{border: '1px solid black', padding: '8px 12px', backgroundColor: 'white', textAlign: 'center'}}>
                {item.name}
                {item.description && item.description.trim() !== "" ? ` (${item.description})` : ""}
              </td>
              <td className="border border-black px-3 py-2 text-center bg-white" style={{border: '1px solid black', padding: '8px 12px', backgroundColor: 'white', textAlign: 'center'}}>{item.quantity !== "" && item.quantity !== null && item.quantity !== undefined ? item.quantity : ''}</td>
              <td className="border border-black px-3 py-2 text-center bg-white" style={{border: '1px solid black', padding: '8px 12px', backgroundColor: 'white', textAlign: 'center'}}>{item.price !== "" && item.price !== null && item.price !== undefined ? `${selectedCurrency}${Number(item.price).toFixed(2)}` : ''}</td>
              <td className="border border-black px-3 py-2 text-center bg-white" style={{border: '1px solid black', padding: '8px 12px', backgroundColor: 'white', textAlign: 'center'}}>{item.hsnSac}</td>
              <td className="border border-black px-3 py-2 text-center bg-white" style={{border: '1px solid black', padding: '8px 12px', backgroundColor: 'white', textAlign: 'center'}}>{selectedCurrency}{calculateSubtotal(item).toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
        </table>
      </div>

      {/* TOTALS */}
      <div className="flex justify-between items-start mb-6">
  {/* Left Side: Notes */}
  <div className="w-1/2 pr-6">
    <div className="flex items-center mb-2">
      <h3 className="font-semibold text-xs">Terms and Conditions:</h3>
    </div>
    <p
  className="text-xs text-gray-800 leading-5"
  style={{
    textAlign: 'left',
    wordSpacing: '0.1em',
    lineHeight: '1.4',
    whiteSpace: 'pre-line',
    marginTop: '4px'
  }}
>
  {notes}
</p>

  </div>

  {/* Right Side: Totals */}
  <div className="w-1/2">
    <div className="space-y-1 text-xs">
      <div className="flex justify-between py-1">
        <span className="font-semibold">Subtotal</span>
        <span className="text-right">{selectedCurrency}{subtotal.toFixed(2)}</span>
      </div>
      <div className="flex justify-between py-1">
        <span>CGST</span>
        <span className="text-right">{cgst > 0 ? `${selectedCurrency}${cgst.toFixed(2)}` : '-'}</span>
      </div>
      <div className="flex justify-between py-1">
        <span>SGST</span>
        <span className="text-right">{sgst > 0 ? `${selectedCurrency}${sgst.toFixed(2)}` : '-'}</span>
      </div>
      <div className="flex justify-between py-1">
        <span>IGST</span>
        <span className="text-right">{igst > 0 ? `${selectedCurrency}${igst.toFixed(2)}` : '-'}</span>
      </div>
      <div className="flex justify-between font-bold bg-gray-800 text-white p-3 rounded mt-2">
        <span>Total</span>
        <span className="text-right">{selectedCurrency}{total.toFixed(2)}</span>
      </div>
    </div>
  </div>
</div>

{/* AUTHORIZATION BLOCK */}
<div className="mt-8 w-full max-w-md ml-auto border-2 border-black">
  {/* Heading */}
  <div className="font-bold text-base border-b-2 border-black px-4 py-3 text-left">Authorization</div>
  {/* Signature area */}
  <div className="px-4 py-6" style={{minHeight: '150px', height: '150px'}}>
    <div className="grid grid-cols-2 h-full">
      <div></div>
      <div className="flex items-center justify-center">
        <div className="text-sm">{formatDateToLong(issueDate)}</div>
      </div>
    </div>
  </div>
  {/* Bottom line */}
  <div className="border-t-2 border-black grid grid-cols-2 h-12 text-sm">
    <div className="flex items-center justify-start pl-4 border-r-2 border-black h-full">Authorized by</div>
    <div className="flex items-center justify-center h-full">Date</div>
  </div>
</div>
<div className="mt-8 text-xs text-gray-700">
  <div className="grid grid-cols-3 items-start">
    {/* Left: Formatted Shipping Address */}
    <div className="leading-6 text-left" style={{wordBreak: 'break-word', lineHeight: '1.5'}}>

      {shipTo && (
        <>
          <p>{[shipTo.street, shipTo.apartment].filter(Boolean).join(', ')}</p>
          <p>{[shipTo.city, shipTo.province].filter(Boolean).join(', ')}</p>
          <p>{[shipTo.country, shipTo.zip].filter(Boolean).join(' ')}</p>
        </>
      )}
    </div>

    {/* Center: Website */}
    <div className="flex items-center justify-center">
      <a
        href="https://www.vistaes.com"
        className="text-green-600 font-semibold hover:underline"
        target="_blank"
        rel="noopener noreferrer"
      >
        www.vistaes.com
      </a>
    </div>

    {/* Right: CIN */}
    <div className="text-right">
      <span className="text-gray-800 font-medium">CIN: U72200TZ2011PTC017012</span>
    </div>
  </div>
</div>



     


      {/* BACK BUTTON */}
      {/* ACTION BUTTONS */}
<div className="flex justify-between items-center mt-10">
  <button
    onClick={() => setShowGeneratedPO(false)}
    className="bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700"
  >
    ← Back to Edit
  </button>
  <button
    onClick={handleGeneratePDF}
    className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 font-semibold"
  >
    Generate PDF
  </button>
</div>


    </div>
  </div>
)}


      <div className="max-w-[1200px] mx-auto py-10 font-sans">
        <h1 className="text-4xl font-bold text-center mb-10">Purchase Order</h1>

        <div className="bg-white border rounded-xl shadow-lg p-8">
          <form onSubmit={e => e.preventDefault()}>
            <section className="mb-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h2 className="text-sm font-semibold text-gray-700 mb-3 capitalize">
                    Bill To
                  </h2>
                  {!customer ? (
                    // Show inline form if no customer
                    <div className="border rounded-lg p-6 bg-gray-50">
                      <h3 className="text-sm font-semibold mb-4">Enter customer details</h3>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="text-sm text-gray-600">Client name</label>
                          <input
                            className="border p-3 w-full rounded text-sm focus:outline-none"
                            value={customerFormData.name}
                            onChange={(e) => {
                              setCustomerFormData({ ...customerFormData, name: e.target.value });
                              validateBillToField('name', e.target.value);
                            }}
                          />
                          {billToErrors.name && <p className="text-xs text-red-500 mt-1">{billToErrors.name}</p>}
                        </div>
                        <div>
                          <label className="text-sm text-gray-600">Company name</label>
                          <input
                            className="border p-3 w-full rounded text-sm focus:outline-none"
                            value={customerFormData.company}
                            onChange={(e) => {
                              setCustomerFormData({ ...customerFormData, company: e.target.value });
                              validateBillToField('company', e.target.value);
                            }}
                          />
                          {billToErrors.company && <p className="text-sm text-red-500 mt-1">{billToErrors.company}</p>}
                        </div>
                        <div>
                          <label className="text-sm text-gray-600">Street & Area</label>
                          <input
                            className="border p-3 w-full rounded text-sm focus:outline-none"
                            value={customerFormData.street}
                            onChange={(e) => {
                              setCustomerFormData({ ...customerFormData, street: e.target.value });
                              validateBillToField('street', e.target.value);
                            }}
                          />
                          {billToErrors.street && <p className="text-sm text-red-500 mt-1">{billToErrors.street}</p>}
                        </div>
                        <div>
                          <label className="text-sm text-gray-600">Apartment, suite</label>
                          <input
                            className="border p-3 w-full rounded text-sm focus:outline-none"
                            value={customerFormData.apartment}
                            onChange={(e) => setCustomerFormData({ ...customerFormData, apartment: e.target.value })}
                          />
                        </div>
                        <div>
                          <label className="text-sm text-gray-600">Zip Code</label>
                          <input
                            className="border p-3 w-full rounded text-sm focus:outline-none"
                            value={customerFormData.zip}
                            onChange={(e) => {
                              setCustomerFormData({ ...customerFormData, zip: e.target.value });
                              validateBillToField('zip', e.target.value);
                            }}
                          />
                          {billToErrors.zip && <p className="text-sm text-red-500 mt-1">{billToErrors.zip}</p>}
                        </div>
                        <div>
                          <label className="text-sm text-gray-600">Country</label>
                          <select
                            className="border p-3 w-full rounded text-sm focus:outline-none"
                            value={customerFormData.countryIsoCode || customerFormData.country}
                            onChange={(e) => {
                              const selectedCountry = countries.find(c => c.isoCode === e.target.value);
                              if (selectedCountry) {
                                const states = State.getStatesOfCountry(selectedCountry.isoCode);
                                setBillToStates(states);
                                setBillToCities([]);
                                setCustomerFormData({ 
                                  ...customerFormData, 
                                  country: selectedCountry.name,
                                  countryIsoCode: selectedCountry.isoCode,
                                  province: "",
                                  provinceIsoCode: "",
                                  city: ""
                                });
                                const currencyMap = {
                                  "IN": "₹",
                                  "US": "$",
                                  "DE": "€",
                                  "GB": "€"
                                };
                                if (currencyMap[selectedCountry.isoCode]) {
                                  setSelectedCurrency(currencyMap[selectedCountry.isoCode]);
                                }
                              }
                            }}
                          >
                            <option value="">Select Country</option>
                            {countries.map(country => (
                              <option key={country.isoCode} value={country.isoCode}>{country.name}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-sm text-gray-600">State/Province</label>
                          <select
                            className="border p-3 w-full rounded text-sm focus:outline-none"
                            value={customerFormData.provinceIsoCode || customerFormData.province}
                            onChange={(e) => {
                              const selectedState = billToStates.find(s => s.isoCode === e.target.value);
                              if (selectedState && customerFormData.countryIsoCode) {
                                const cities = City.getCitiesOfState(customerFormData.countryIsoCode, selectedState.isoCode);
                                setBillToCities(cities);
                                setCustomerFormData({ 
                                  ...customerFormData, 
                                  province: selectedState.name,
                                  provinceIsoCode: selectedState.isoCode,
                                  city: ""
                                });
                              }
                            }}
                            disabled={!customerFormData.countryIsoCode || billToStates.length === 0}
                          >
                            <option value="">Select State/Province</option>
                            {billToStates.map(state => (
                              <option key={state.isoCode} value={state.isoCode}>{state.name}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-sm text-gray-600">City</label>
                          <select
                            className="border p-3 w-full rounded text-sm focus:outline-none"
                            value={customerFormData.city}
                            onChange={(e) => setCustomerFormData({ ...customerFormData, city: e.target.value })}
                            disabled={!customerFormData.provinceIsoCode || billToCities.length === 0}
                          >
                            <option value="">Select City</option>
                            {billToCities.map(city => (
                              <option key={city.name} value={city.name}>{city.name}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-sm text-gray-600">Phone Number</label>
                          <div className="flex">
                            <span className="border border-r-0 p-3 bg-gray-100 rounded-l text-sm">{getCountryCode(customerFormData.countryIsoCode || customerFormData.country)}</span>
                            <input
                              className="border p-3 w-full rounded-r text-sm focus:outline-none"
                              value={customerFormData.phone}
                              onChange={(e) => {
                                setCustomerFormData({ ...customerFormData, phone: e.target.value });
                                validateBillToField('phone', e.target.value);
                              }}
                            />
                          </div>
                          {billToErrors.phone && <p className="text-sm text-red-500 mt-1">{billToErrors.phone}</p>}
                        </div>
                        <div>
                          <label className="text-sm text-gray-600">PAN (case sensitive)</label>
                          <input
                            className="border p-3 w-full rounded text-sm focus:outline-none"
                            value={customerFormData.pan}
                            onChange={(e) => {
                              setCustomerFormData({ ...customerFormData, pan: e.target.value });
                              validateBillToField('pan', e.target.value);
                            }}
                          />
                          {billToErrors.pan && <p className="text-sm text-red-500 mt-1">{billToErrors.pan}</p>}
                        </div>
                        <div>
                          <label className="text-sm text-gray-600">GSTIN (case sensitive)</label>
                          <input
                            className="border p-3 w-full rounded text-sm focus:outline-none"
                            value={customerFormData.gstin}
                            onChange={(e) => {
                              setCustomerFormData({ ...customerFormData, gstin: e.target.value });
                              validateBillToField('gstin', e.target.value);
                            }}
                          />
                          {billToErrors.gstin && <p className="text-sm text-red-500 mt-1">{billToErrors.gstin}</p>}
                        </div>
                      </div>
                      <div className="flex justify-end mt-4">
                        <button
                          type="button"
                          className="bg-green-600 text-white px-6 py-2 rounded text-sm hover:bg-green-700"
                          onClick={() => {
                            if (validateCustomerForm()) {
                              setCustomer(customerFormData);
                            }
                          }}
                        >
                          Add
                        </button>
                      </div>
                      </div>
                    ) : (
                    // Show customer info if exists
                    <div className="border p-3 rounded bg-gray-50">
                      <div className="flex justify-between items-start mb-2">
                        <h3 className="font-semibold text-sm">{customer.company}</h3>
                        <button
                          type="button"
                          className="text-blue-600 text-xs hover:underline"
                          onClick={() => setCustomer(null)}
                        >
                          Edit
                        </button>
                      </div>
                      <div className="text-xs text-gray-700 leading-tight space-y-1">
                        <div><strong>Name:</strong> {customer.name}</div>
                        <div><strong>Address:</strong> {[customer.street, customer.apartment].filter(Boolean).join(", ")}</div>
                        <div>{customer.city}, {customer.province} - {customer.zip}</div>
                        <div><strong>Country:</strong> {customer.country}</div>
                        <div><strong>PAN:</strong> {customer.pan}</div>
                        <div><strong>GSTIN:</strong> {customer.gstin}</div>
                        <div><strong>Phone:</strong> {customer.phone}</div>
                  </div>
                    </div>
                  )}
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-gray-700 mb-3 capitalize flex justify-between items-center">
                    <span>Ship To</span>
                    <select
                      className="text-xs border rounded px-2 py-1 focus:outline-none"
                      value={selectedOfficeLocation?.id || ''}
                      onChange={(e) => {
                        const location = officeLocations.find(loc => loc.id === e.target.value);
                        if (location) {
                          handleOfficeLocationSelect(location);
                        }
                      }}
                    >
                      <option value="">Select Location</option>
                      {officeLocations.map((location) => (
                        <option key={location.id} value={location.id}>
                          {location.name}
                        </option>
                      ))}
                    </select>
                  </h2>
                  {!shipTo ? (
                    <div className="border rounded-lg p-6 bg-gray-50">
                      <h3 className="text-sm font-semibold mb-4">Enter shipping details</h3>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="text-sm text-gray-600">Client name</label>
                          <input
                            className="border p-3 w-full rounded text-sm focus:outline-none"
                            value={shipToFormData.name}
                            onChange={(e) => {
                              setShipToFormData({ ...shipToFormData, name: e.target.value });
                              validateShipToField('name', e.target.value);
                            }}
                          />
                          {shipToErrors.name && <p className="text-sm text-red-500 mt-1">{shipToErrors.name}</p>}
                        </div>
                        <div>
                          <label className="text-sm text-gray-600">Company name</label>
                          <input
                            className="border p-3 w-full rounded text-sm focus:outline-none"
                            value={shipToFormData.company}
                            onChange={(e) => {
                              setShipToFormData({ ...shipToFormData, company: e.target.value });
                              validateShipToField('company', e.target.value);
                            }}
                          />
                          {shipToErrors.company && <p className="text-sm text-red-500 mt-1">{shipToErrors.company}</p>}
                        </div>
                        <div>
                          <label className="text-sm text-gray-600">Street & Area</label>
                          <input
                            className="border p-3 w-full rounded text-sm focus:outline-none"
                            value={shipToFormData.street}
                            onChange={(e) => {
                              setShipToFormData({ ...shipToFormData, street: e.target.value });
                              validateShipToField('street', e.target.value);
                            }}
                          />
                          {shipToErrors.street && <p className="text-sm text-red-500 mt-1">{shipToErrors.street}</p>}
                        </div>
                        <div>
                          <label className="text-sm text-gray-600">Apartment, suite</label>
                          <input
                            className="border p-3 w-full rounded text-sm focus:outline-none"
                            value={shipToFormData.apartment}
                            onChange={(e) => setShipToFormData({ ...shipToFormData, apartment: e.target.value })}
                          />
                        </div>
                        <div>
                          <label className="text-sm text-gray-600">Zip Code</label>
                          <input
                            className="border p-3 w-full rounded text-sm focus:outline-none"
                            value={shipToFormData.zip}
                            onChange={(e) => {
                              setShipToFormData({ ...shipToFormData, zip: e.target.value });
                              validateShipToField('zip', e.target.value);
                            }}
                          />
                          {shipToErrors.zip && <p className="text-sm text-red-500 mt-1">{shipToErrors.zip}</p>}
                        </div>
                        <div>
                          <label className="text-sm text-gray-600">Country</label>
                          <select
                            className="border p-3 w-full rounded text-sm focus:outline-none"
                            value={shipToFormData.countryIsoCode || shipToFormData.country}
                            onChange={(e) => {
                              const selectedCountry = countries.find(c => c.isoCode === e.target.value);
                              if (selectedCountry) {
                                const states = State.getStatesOfCountry(selectedCountry.isoCode);
                                setShipToStates(states);
                                setShipToCities([]);
                                setShipToFormData({ 
                                  ...shipToFormData, 
                                  country: selectedCountry.name,
                                  countryIsoCode: selectedCountry.isoCode,
                                  province: "",
                                  provinceIsoCode: "",
                                  city: ""
                                });
                                const currencyMap = {
                                  "IN": "₹",
                                  "US": "$",
                                  "DE": "€",
                                  "GB": "€"
                                };
                                if (currencyMap[selectedCountry.isoCode]) {
                                  setSelectedCurrency(currencyMap[selectedCountry.isoCode]);
                                }
                              }
                            }}
                          >
                            <option value="">Select Country</option>
                            {countries.map(country => (
                              <option key={country.isoCode} value={country.isoCode}>{country.name}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-sm text-gray-600">State/Province</label>
                          <select
                            className="border p-3 w-full rounded text-sm focus:outline-none"
                            value={shipToFormData.provinceIsoCode || shipToFormData.province}
                            onChange={(e) => {
                              const selectedState = shipToStates.find(s => s.isoCode === e.target.value);
                              if (selectedState && shipToFormData.countryIsoCode) {
                                const cities = City.getCitiesOfState(shipToFormData.countryIsoCode, selectedState.isoCode);
                                setShipToCities(cities);
                                setShipToFormData({ 
                                  ...shipToFormData, 
                                  province: selectedState.name,
                                  provinceIsoCode: selectedState.isoCode,
                                  city: ""
                                });
                              }
                            }}
                            disabled={!shipToFormData.countryIsoCode || shipToStates.length === 0}
                          >
                            <option value="">Select State/Province</option>
                            {shipToStates.map(state => (
                              <option key={state.isoCode} value={state.isoCode}>{state.name}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-sm text-gray-600">City</label>
                          <select
                            className="border p-3 w-full rounded text-sm focus:outline-none"
                            value={shipToFormData.city}
                            onChange={(e) => setShipToFormData({ ...shipToFormData, city: e.target.value })}
                            disabled={!shipToFormData.provinceIsoCode || shipToCities.length === 0}
                          >
                            <option value="">Select City</option>
                            {shipToCities.map(city => (
                              <option key={city.name} value={city.name}>{city.name}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-sm text-gray-600">Phone Number</label>
                          <div className="flex">
                            <span className="border border-r-0 p-3 bg-gray-100 rounded-l text-sm">{getCountryCode(shipToFormData.countryIsoCode || shipToFormData.country)}</span>
                            <input
                              className="border p-3 w-full rounded-r text-sm focus:outline-none"
                              value={shipToFormData.phone}
                              onChange={(e) => {
                                setShipToFormData({ ...shipToFormData, phone: e.target.value });
                                validateShipToField('phone', e.target.value);
                              }}
                            />
                          </div>
                          {shipToErrors.phone && <p className="text-sm text-red-500 mt-1">{shipToErrors.phone}</p>}
                        </div>
                      </div>
                      <div className="flex justify-end mt-4">
                        <button
                          type="button"
                          className="bg-green-600 text-white px-6 py-2 rounded text-sm hover:bg-green-700"
                          onClick={() => {
                            if (validateShipToForm()) {
                              setShipTo(shipToFormData);
                            }
                          }}
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="border p-3 rounded bg-gray-50">
                      <div className="flex justify-between items-start mb-2">
                        <h3 className="font-semibold text-sm">{shipTo.company}</h3>
                        <button
                          type="button"
                          className="text-blue-600 text-xs hover:underline"
                          onClick={() => setShipTo(null)}
                        >
                          Edit
                        </button>
                      </div>
                      <div className="text-xs text-gray-700 leading-tight space-y-1">
                        <div><strong>Name:</strong> {shipTo.name}</div>
                        <div><strong>Address:</strong> {[shipTo.street, shipTo.apartment].filter(Boolean).join(", ")}</div>
                        <div>{shipTo.city}, {shipTo.province} - {shipTo.zip}</div>
                        <div><strong>Country:</strong> {shipTo.country}</div>
                        <div><strong>Phone:</strong> {shipTo.phone}</div>
                      </div>
                    </div>
                  )}
                </div>
                <div className="md:col-span-2">
                  <h2 className="text-sm font-semibold text-gray-700 mb-3 capitalize mt-6">
                    Requisitioner Details
                  </h2>
                  {!requisitioner ? (
                    <div className="border rounded-lg p-6 bg-gray-50">
                      <h3 className="text-sm font-semibold mb-4">Enter requisitioner details</h3>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="text-sm text-gray-600">Requisitioner Name</label>
                          <input
                            className="border p-3 w-full rounded text-sm focus:outline-none"
                            value={reqFormData.name}
                            onChange={(e) => setReqFormData({ ...reqFormData, name: e.target.value })}
                          />
                          {reqErrors.name && <p className="text-sm text-red-500 mt-1">{reqErrors.name}</p>}
                        </div>
                        <div>
                          <label className="text-sm text-gray-600">Shipped Via</label>
                          <input
                            className="border p-3 w-full rounded text-sm focus:outline-none"
                            value={reqFormData.shippedVia}
                            onChange={(e) => setReqFormData({ ...reqFormData, shippedVia: e.target.value })}
                          />
                          {reqErrors.shippedVia && <p className="text-sm text-red-500 mt-1">{reqErrors.shippedVia}</p>}
                        </div>
                        <div>
                          <label className="text-sm text-gray-600">F.O.B Destination</label>
                          <input
                            className="border p-3 w-full rounded text-sm focus:outline-none"
                            value={reqFormData.fob}
                            onChange={(e) => setReqFormData({ ...reqFormData, fob: e.target.value })}
                          />
                          {reqErrors.fob && <p className="text-sm text-red-500 mt-1">{reqErrors.fob}</p>}
                        </div>
                        <div>
                          <label className="text-sm text-gray-600">Terms</label>
                          <input
                            className="border p-3 w-full rounded text-sm focus:outline-none"
                            value={reqFormData.terms}
                            onChange={(e) => setReqFormData({ ...reqFormData, terms: e.target.value })}
                          />
                          {reqErrors.terms && <p className="text-sm text-red-500 mt-1">{reqErrors.terms}</p>}
                        </div>
                      </div>
                      <div className="flex justify-end mt-4">
                        <button
                          type="button"
                          className="bg-green-600 text-white px-6 py-2 rounded text-sm hover:bg-green-700"
                          onClick={() => {
                            if (validateReqForm()) {
                              setRequisitioner(reqFormData);
                            }
                          }}
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="border p-3 rounded bg-gray-50">
                      <div className="flex justify-between items-start mb-2">
                        <h3 className="font-semibold text-sm">Requisitioner Info</h3>
                        <button
                          type="button"
                          className="text-blue-600 text-xs hover:underline"
                          onClick={() => setRequisitioner(null)}
                        >
                          Edit
                        </button>
                      </div>
                      <div className="text-sm text-gray-700 leading-relaxed space-y-1">
                        <div><strong>Name:</strong> {requisitioner.name}</div>
                        <div><strong>Shipped Via:</strong> {requisitioner.shippedVia}</div>
                        <div><strong>F.O.B:</strong> {requisitioner.fob}</div>
                        <div><strong>Terms:</strong> {requisitioner.terms}</div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>

            <hr className="my-8" />

            <section className="grid grid-cols-2 gap-4 mb-8">
              <div>
                <label className="text-sm text-gray-700 font-medium">Reference number </label>
                <input
                  type="text"
                  name="reference"
                  className="border p-2 w-full rounded focus:outline-none focus:ring-0"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm text-gray-700 font-medium">PO date </label>
                <input type="date" name="issueDate" className="border p-2 w-full rounded focus:outline-none focus:ring-0" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} />
              </div>
            </section>

            <section className="grid grid-cols-2 gap-4 mb-8">
              <div>
                <label className="text-sm text-gray-700 font-medium">Date and Time </label>
                <input 
                  type="datetime-local" 
                  name="dateTime" 
                  className="border p-2 w-full rounded focus:outline-none focus:ring-0" 
                  value={dateTime} 
                  onChange={(e) => setDateTime(e.target.value)} 
                />
              </div>
            </section>

            <section className="mb-8">
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Select Currency</label>
                  <select
                    className="border p-2 w-full rounded focus:outline-none focus:ring-0"
                    name="currency"
                    value={selectedCurrency}
                    onChange={(e) => setSelectedCurrency(e.target.value)}
                  >
                    <option value="">-- Select Currency --</option>
                    <option value="$">USD ($)</option>
                    <option value="₹">INR (₹)</option>
                    <option value="€">Euro (€)</option>
                  </select>
                  {selectedCurrency && (
                    <p className="text-xs text-blue-600 mt-1">
                      💡 Currency auto-selected based on country (You can change it here if you want)
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Project Name</label>
                  <input
                    type="text"
                    className="border p-2 w-full rounded focus:outline-none focus:ring-0"
                    placeholder="Enter project name"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                  />
                </div>
              </div>
            </section>

            <hr className="my-8" />

            <section className="mb-8">
              
              <div className="grid grid-cols-7 gap-2 font-medium text-sm text-gray-600 capitalize tracking-wide border-b pb-2">
                <div className="col-span-2">Item & Description</div>
                <div>Quantity</div>
                <div>Unit Price</div>
                <div>HSN/SAC</div>
                <div>Tax (%)</div>
                <div>Total</div>
              </div>

              {items.map((item, idx) => (
                <div key={idx} className="grid grid-cols-7 gap-2 items-start py-2 border-b">
                  <div className="col-span-2">
                    <input
                      type="text"
                      name={`item-name-${idx}`}
                      placeholder="Item name"
                      className="border p-2 rounded w-full mb-1 focus:outline-none focus:ring-0"
                      value={item.name}
                      onChange={(e) => updateItem(idx, "name", e.target.value)}
                    />
                    <textarea
                      name={`item-description-${idx}`}
                      placeholder="Description (Optional)"
                      className="border p-2 rounded w-full focus:outline-none focus:ring-0"
                      value={item.description}
                      onChange={(e) => updateItem(idx, "description", e.target.value)}
                    />
                  </div>
                  <input
                    type="number"
                    name={`item-quantity-${idx}`}
                    className="border p-2 rounded focus:outline-none focus:ring-0"
                    value={item.quantity === "" || item.quantity === 0 ? "" : item.quantity}
                    onChange={(e) => updateItem(idx, "quantity", e.target.value === "" ? "" : (isNaN(Number(e.target.value)) ? "" : Number(e.target.value)))}
                  />
                  <div className="w-full">
                    <input
                      type="number"
                      name={`item-price-${idx}`}
                      className="border p-2 rounded w-full bg-white focus:outline-none focus:ring-0"
                      value={item.price === "" || item.price === 0 ? "" : item.price}
                      onChange={(e) => updateItem(idx, "price", e.target.value === "" ? "" : (isNaN(Number(e.target.value)) ? "" : Number(e.target.value)))}
                    />
                  </div>
                  <input
                    type="text"
                    name={`item-hsnSac-${idx}`}
                    className="border p-2 rounded focus:outline-none focus:ring-0"
                    
                    value={item.hsnSac}
                    onChange={(e) => updateItem(idx, "hsnSac", e.target.value)}
                  />
                  <input
                    type="number"
                    name={`item-tax-${idx}`}
                    className="border p-2 rounded focus:outline-none focus:ring-0"
                    value={item.tax === "" || item.tax === 0 ? "" : item.tax}
                    onChange={(e) => updateItem(idx, "tax", e.target.value === "" ? "" : (isNaN(Number(e.target.value)) ? "" : Number(e.target.value)))}
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-gray-800">
                      {selectedCurrency && `${selectedCurrency}`} {calculateSubtotal(item).toFixed(2)}
                    </span>
                    <button
                      className="text-red-500 hover:text-red-700 ml-2"
                      onClick={() => {
                        // Prevent removing the last item
                        if (items.length <= 1) {
                          setShowNoItemsPopup(true);
                          return;
                        }
                        const updated = [...items];
                        updated.splice(idx, 1);
                        setItems(updated);
                      }}
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}

              <button
                className="text-blue-600 mt-3 text-sm hover:underline"
                onClick={addItem}
              >
                + Add item
              </button>
            </section>

            <hr className="my-8" />

            <section className="grid grid-cols-2 gap-4 mb-6">
              <div>
                <div className="flex items-center mb-2">
                  <label className="text-sm font-medium text-gray-700">Terms and Conditions</label>
                  <button
                    className="text-blue-600 text-sm hover:underline ml-2"
                    onClick={() => setIsEditingNotes(true)}
                  >
                    Edit
                  </button>
                </div>
                <textarea
                  placeholder="Add terms and conditions..."
                  name="notes"
                  className="border p-2 h-24 focus:outline-none focus:ring-0"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <div className="bg-gray-100 p-4">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{selectedCurrency && `${selectedCurrency}`} {items.reduce((acc, item) => acc + calculateSubtotal(item), 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-bold text-white bg-gray-800 p-2 mt-3 rounded">
                  <span>Total</span>
                  <span>{selectedCurrency && `${selectedCurrency}`} {totalAmount.toFixed(2)}</span>
                </div>
              </div>
            </section>
          </form>

          <div className="text-right">
            <button
              className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700"
              onClick={async () => {
                // Check if there are any items with actual data
                const hasValidItems = items.some(item => 
                  item.name.trim() !== "" || 
                  item.description.trim() !== "" || 
                  (item.quantity !== "" && Number(item.quantity) > 0 && item.price !== "" && Number(item.price) > 0)
                );
                
                if (!hasValidItems) {
                  setShowNoItemsPopup(true);
                  return;
                }
                
                // Show the generated PO first
                setShowGeneratedPO(true);
                
                // Note: PDF generation and S3 upload will happen in handleGeneratePDF
                // PO details will be saved after S3 upload completes
                // No need to call savePODetailsToDB here anymore as it's called from handleGeneratePDF
              }}
            >
              Generate Document
            </button>
          </div>
        </div>
      </div>

      {/* No Items Popup */}
      {showNoItemsPopup && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center">
          <div className="bg-white p-6 rounded-lg shadow-xl max-w-md mx-4">
            <div className="flex items-center mb-4">
              <div className="flex-shrink-0">
                <svg className="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
              </div>
              <div className="ml-3">
                <h3 className="text-lg font-medium text-gray-900">
                  Cannot Remove Last Item
                </h3>
              </div>
            </div>
            <div className="mb-4">
              <p className="text-sm text-gray-500">
                A Purchase Order must contain at least one item. Please add item details before generating the document.
              </p>
            </div>
            <div className="flex justify-end">
              <button
                className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
                onClick={() => setShowNoItemsPopup(false)}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Notes Edit Modal */}
      {isEditingNotes && (
        <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
          <div className="bg-white p-8 rounded shadow-lg w-full max-w-3xl relative">
            <h2 className="text-xl font-bold mb-4">Edit Terms and Conditions</h2>
            <button
              className="absolute top-4 right-4 text-gray-500 text-xl"
              onClick={() => setIsEditingNotes(false)}
            >
              &times;
            </button>
            <textarea
              className="border p-4 w-full h-96 rounded focus:outline-none focus:ring-0"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Enter terms and conditions..."
            />
            <div className="flex justify-between items-center mt-6">
              <button
                className="bg-gray-600 text-white px-6 py-2 rounded hover:bg-gray-700"
                onClick={() => setIsEditingNotes(false)}
              >
                Cancel
              </button>
              <button
                className="bg-green-600 text-white px-6 py-2 rounded hover:bg-green-700"
                onClick={() => setIsEditingNotes(false)}
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}

// Dashboard Component
const Dashboard = ({ data, isLoading, error, onLoadData, onPONumberClick }) => {
  useEffect(() => {
    onLoadData();
  }, []);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
              <p className="mt-2 text-sm text-gray-600">
                Purchase Order Details from Database
              </p>
            </div>
            <button
              onClick={onLoadData}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
              disabled={isLoading}
            >
              {isLoading ? 'Loading...' : 'Refresh Data'}
            </button>
          </div>
        </div>

        {/* Dashboard Content */}
        <div className="bg-white rounded-lg shadow-sm border">
          {error ? (
            <div className="p-8 text-center">
              <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
                <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">Connection Error</h2>
              <p className="text-gray-600 mb-4">{error}</p>
              <p className="text-sm text-gray-500">
                Please make sure the server is running by executing: <code className="bg-gray-100 px-2 py-1 rounded">npm run server</code>
              </p>
            </div>
          ) : isLoading ? (
            <div className="p-8 text-center">
              <div className="mx-auto w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mb-4">
                <svg className="w-8 h-8 text-blue-600 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              </div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">Loading Data...</h2>
              <p className="text-gray-600">Fetching purchase order details from database</p>
            </div>
          ) : data.length === 0 ? (
            <div className="p-8 text-center">
              <div className="mx-auto w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">No Data Found</h2>
              <p className="text-gray-600">No purchase orders have been generated yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 tracking-wider">
                      S.No
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 tracking-wider">
                      PO Number
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 tracking-wider">
                      Reference No
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 tracking-wider">
                      Date & Time
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 tracking-wider">
                      Project Name
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 tracking-wider">
                      Vendor Name
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 tracking-wider">
                      Total Amount
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {data.map((item, index) => (
                    <tr key={item._id || index} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {item.s_no}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        <button
                          className="text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
                          onClick={() => onPONumberClick(item)}
                        >
                          {item.po_number}
                        </button>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {item.reference_no || 'N/A'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {item.date_time ? new Date(item.date_time).toLocaleString('en-GB', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: true
                        }) : 'N/A'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {item.project_name || 'N/A'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {item.vendor_name}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {item.currency || '₹'}{item.total_amount?.toFixed(2) || '0.00'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default App;

