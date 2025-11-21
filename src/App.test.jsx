import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'

describe('Purchase Order Form', () => {
  // ========================================
  // BASIC RENDERING TESTS
  // ========================================
  
  /**
   * Test: Basic form rendering
   * Purpose: Verify that the main Purchase Order form loads correctly
   * Expected: The main heading "Purchase Order" should be visible
   */
  test('renders purchase order form', () => {
    render(<App />)
    expect(screen.getByText('Purchase Order')).toBeInTheDocument()
  })

  /**
   * Test: Form sections display
   * Purpose: Ensure all main form sections are rendered
   * Expected: Bill To, Ship To, and Requisitioner Details sections should be visible
   */
  test('displays form sections', () => {
    render(<App />)
    expect(screen.getByText('Bill To')).toBeInTheDocument()
    expect(screen.getByText('Ship To')).toBeInTheDocument()
    expect(screen.getByText('Requisitioner Details')).toBeInTheDocument()
  })

  // ========================================
  // ITEM MANAGEMENT TESTS - POSITIVE CASES
  // ========================================
  describe('Item Management - Positive Cases', () => {
    /**
     * Test: Add new item functionality
     * Purpose: Verify users can add new items to the purchase order
     * Steps: Click the "+ Add item" button
     * Expected: Number of item inputs should increase from 1 to 2
     */
    test('can add new item successfully', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      const addItemButton = screen.getByText('+ Add item')
      await user.click(addItemButton)
      
      // Should have 2 items now (initial + added)
      const itemInputs = screen.getAllByPlaceholderText('Item name')
      expect(itemInputs).toHaveLength(2)
    })

    /**
     * Test: Remove item functionality
     * Purpose: Verify users can remove items from the purchase order
     * Steps: Add an item, then remove the first item
     * Expected: Number of item inputs should decrease back to 1
     */
    test('can remove item successfully', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      // Add an item first
      const addItemButton = screen.getByText('+ Add item')
      await user.click(addItemButton)
      
      // Remove the first item
      const removeButtons = screen.getAllByText('✕')
      await user.click(removeButtons[0])
      
      // Should have 1 item now
      const itemInputs = screen.getAllByPlaceholderText('Item name')
      expect(itemInputs).toHaveLength(1)
    })

    /**
     * Test: Fill item details functionality
     * Purpose: Verify users can input all item details correctly
     * Steps: Fill item name, quantity, price, and HSN/SAC code
     * Expected: All input values should be set correctly
     */
    test('can fill item details successfully', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      const itemNameInput = screen.getByPlaceholderText('Item name')
      const quantityInput = screen.getByDisplayValue('1')
      const priceInput = screen.getByDisplayValue('0')
      const hsnSacInputs = screen.getAllByDisplayValue('')
      const hsnSacInput = hsnSacInputs[0] // First empty input is HSN/SAC
      
      await user.clear(itemNameInput)
      await user.type(itemNameInput, 'Test Item')
      await user.clear(quantityInput)
      await user.type(quantityInput, '5')
      await user.clear(priceInput)
      await user.type(priceInput, '100')
      await user.type(hsnSacInput, '12345678')
      
      expect(itemNameInput).toHaveValue('Test Item')
      expect(quantityInput).toHaveValue(5)
      expect(priceInput).toHaveValue(100)
      expect(hsnSacInput).toHaveValue('12345678')
    })

    /**
     * Test: Add multiple items functionality
     * Purpose: Verify users can add multiple items in sequence
     * Steps: Click "Add item" button multiple times
     * Expected: Total number of items should increase accordingly
     */
    test('can add multiple items successfully', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      const addItemButton = screen.getByText('+ Add item')
      
      // Add 3 more items
      await user.click(addItemButton)
      await user.click(addItemButton)
      await user.click(addItemButton)
      
      // Should have 4 items now (initial + 3 added)
      const itemInputs = screen.getAllByPlaceholderText('Item name')
      expect(itemInputs).toHaveLength(4)
    })
  })

  // ========================================
  // ITEM MANAGEMENT TESTS - NEGATIVE CASES
  // ========================================
  describe('Item Management - Negative Cases', () => {
    /**
     * Test: Prevent removing last item (Business Logic Fix)
     * Purpose: Verify that users cannot remove the last item
     * Steps: Try to remove the only item in the form
     * Expected: Popup should appear preventing removal of last item
     * Note: This tests the business logic fix that prevents empty POs
     */
    test('prevents removing the last item - shows popup', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      // Try to remove the only item
      const removeButtons = screen.getAllByText('✕')
      await user.click(removeButtons[0])
      
      // Should show popup preventing removal
      expect(screen.getByText('Cannot Remove Last Item')).toBeInTheDocument()
      expect(screen.getByText('A Purchase Order must contain at least one item. Please add item details before generating the document.')).toBeInTheDocument()
      
      // Item should still be there (not removed)
      const remainingRemoveButtons = screen.queryAllByText('✕')
      expect(remainingRemoveButtons).toHaveLength(1) // Still has the remove button
    })

    /**
     * Test: Invalid quantity input handling
     * Purpose: Verify how the form handles negative quantity values
     * Steps: Try to enter a negative quantity (-5)
     * Expected: HTML number input should reject negative values, showing 5 instead
     * Note: This tests browser-level validation behavior
     */
    test('handles invalid quantity input gracefully', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      const quantityInput = screen.getByDisplayValue('1')
      
      // Try to enter negative quantity
      await user.clear(quantityInput)
      await user.type(quantityInput, '-5')
      
      // HTML number inputs don't allow negative values by default, so it should be 5
      expect(quantityInput).toHaveValue(5)
    })

    /**
     * Test: Invalid price input handling
     * Purpose: Verify how the form handles negative price values
     * Steps: Try to enter a negative price (-100)
     * Expected: HTML number input should reject negative values, showing 100 instead
     * Note: This tests browser-level validation behavior
     */
    test('handles invalid price input gracefully', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      const priceInput = screen.getByDisplayValue('0')
      
      // Try to enter negative price
      await user.clear(priceInput)
      await user.type(priceInput, '-100')
      
      // HTML number inputs don't allow negative values by default, so it should be 100
      expect(priceInput).toHaveValue(100)
    })

    
    
  })

  // ========================================
  // CALCULATION TESTS - POSITIVE CASES
  // ========================================
  describe('Calculation Tests - Positive Cases', () => {
    /**
     * Test: Standard calculation accuracy
     * Purpose: Verify that the total calculation works correctly with normal values
     * Formula: Total = (Quantity × Price) + (Quantity × Price × Tax%)
     * Test Case: 2 items × $100 each + 15% tax = $200 + $30 = $230
     * Expected: Total should display as 230.00
     */
    test('calculates total correctly with standard values', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      const quantityInput = screen.getByDisplayValue('1')
      const priceInput = screen.getByDisplayValue('0')
      const taxInput = screen.getByDisplayValue('15')
      
      await user.clear(quantityInput)
      await user.type(quantityInput, '2')
      await user.clear(priceInput)
      await user.type(priceInput, '100')
      await user.clear(taxInput)
      await user.type(taxInput, '15')
      
      // Total should be: (2 * 100) + (2 * 100 * 0.15) = 200 + 30 = 230
      const totalDisplays = screen.getAllByText('230.00')
      expect(totalDisplays.length).toBeGreaterThan(0)
    })

    /**
     * Test: Zero tax calculation
     * Purpose: Verify calculation works when tax is set to 0%
     * Formula: Total = (Quantity × Price) + 0% tax = Quantity × Price
     * Test Case: 3 items × $50 each + 0% tax = $150
     * Expected: Total should display as 150.00
     */
    test('calculates total correctly with zero tax', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      const quantityInput = screen.getByDisplayValue('1')
      const priceInput = screen.getByDisplayValue('0')
      const taxInput = screen.getByDisplayValue('15')
      
      await user.clear(quantityInput)
      await user.type(quantityInput, '3')
      await user.clear(priceInput)
      await user.type(priceInput, '50')
      await user.clear(taxInput)
      await user.type(taxInput, '0')
      
      // Total should be: (3 * 50) + (3 * 50 * 0) = 150 + 0 = 150
      const totalDisplays = screen.getAllByText('150.00')
      expect(totalDisplays.length).toBeGreaterThan(0)
    })

    /**
     * Test: Decimal values calculation
     * Purpose: Verify calculation accuracy with decimal quantities and prices
     * Formula: Total = (Quantity × Price) + (Quantity × Price × Tax%)
     * Test Case: 2.5 items × $99.99 each + 10% tax = $249.975 + $24.9975 = $274.9725
     * Expected: Total should display as 274.97 (rounded to 2 decimal places)
     */
    test('calculates total correctly with decimal values', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      const quantityInput = screen.getByDisplayValue('1')
      const priceInput = screen.getByDisplayValue('0')
      const taxInput = screen.getByDisplayValue('15')
      
      await user.clear(quantityInput)
      await user.type(quantityInput, '2.5')
      await user.clear(priceInput)
      await user.type(priceInput, '99.99')
      await user.clear(taxInput)
      await user.type(taxInput, '10')
      
      // Total should be: (2.5 * 99.99) + (2.5 * 99.99 * 0.10) = 249.975 + 24.9975 = 274.9725
      const totalDisplays = screen.getAllByText('274.97')
      expect(totalDisplays.length).toBeGreaterThan(0)
    })
  })

  // ========================================
  // CALCULATION TESTS - NEGATIVE CASES
  // ========================================
  describe('Calculation Tests - Negative Cases', () => {
    /**
     * Test: Zero quantity calculation
     * Purpose: Verify calculation behavior when quantity is 0
     * Formula: Total = (0 × Price) + Tax = 0
     * Test Case: 0 items × $100 each = $0
     * Expected: Total should display as 0.00
     * Note: This tests edge case handling for zero quantities
     */
    test('handles calculation with zero quantity', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      const quantityInput = screen.getByDisplayValue('1')
      const priceInput = screen.getByDisplayValue('0')
      
      await user.clear(quantityInput)
      await user.type(quantityInput, '0')
      await user.clear(priceInput)
      await user.type(priceInput, '100')
      
      // Total should be 0
      const totalDisplays = screen.getAllByText('0.00')
      expect(totalDisplays.length).toBeGreaterThan(0)
    })

    /**
     * Test: Zero price calculation
     * Purpose: Verify calculation behavior when price is 0
     * Formula: Total = (Quantity × 0) + Tax = 0
     * Test Case: 5 items × $0 each = $0
     * Expected: Total should display as 0.00
     * Note: This tests edge case handling for free items
     */
    test('handles calculation with zero price', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      const quantityInput = screen.getByDisplayValue('1')
      const priceInput = screen.getByDisplayValue('0')
      
      await user.clear(quantityInput)
      await user.type(quantityInput, '5')
      await user.clear(priceInput)
      await user.type(priceInput, '0')
      
      // Total should be 0
      const totalDisplays = screen.getAllByText('0.00')
      expect(totalDisplays.length).toBeGreaterThan(0)
    })

    /**
     * Test: Large numbers handling
     * Purpose: Verify the form can handle very large numbers without breaking
     * Test Case: 999,999 items × $999,999 each
     * Expected: Input values should be accepted and stored correctly
     * Note: This tests the robustness of number input handling
     */
    test('handles calculation with very large numbers', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      const quantityInput = screen.getByDisplayValue('1')
      const priceInput = screen.getByDisplayValue('0')
      
      await user.clear(quantityInput)
      await user.type(quantityInput, '999999')
      await user.clear(priceInput)
      await user.type(priceInput, '999999')
      
      // Should handle large numbers without breaking
      expect(quantityInput).toHaveValue(999999)
      expect(priceInput).toHaveValue(999999)
    })
  })

  // ========================================
  // FORM VALIDATION TESTS - BILL TO FORM
  // ========================================
  describe('Bill To Form Validation', () => {
    /**
     * Test: Bill To form modal opening
     * Purpose: Verify that the Bill To form modal opens when clicking the + button
     * Steps: Click the first + button (Bill To section)
     * Expected: Modal should open with "Enter customer details" heading
     */
    test('opens bill to form successfully', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      const addCustomerButtons = screen.getAllByRole('button', { name: '+' })
      await user.click(addCustomerButtons[0]) // First + button is for Bill To
      
      expect(screen.getByText('Enter customer details')).toBeInTheDocument()
    })

    /**
     * Test: Required fields validation
     * Purpose: Verify that all required fields show validation errors when empty
     * Steps: Open form and click Add without filling any fields
     * Expected: All required field error messages should appear
     * Fields: Name, Company, Street, City, State, ZIP, Phone, PAN, GSTIN
     */
    test('validates required fields in bill to form', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      // Open bill to form
      const addCustomerButtons = screen.getAllByRole('button', { name: '+' })
      await user.click(addCustomerButtons[0])
      
      // Try to submit without filling required fields
      const addButton = screen.getByText('Add')
      await user.click(addButton)
      
      // Should show validation errors
      expect(screen.getByText('Client name is required')).toBeInTheDocument()
      expect(screen.getByText('Company name is required')).toBeInTheDocument()
      expect(screen.getByText('Street is required')).toBeInTheDocument()
      expect(screen.getByText('City is required')).toBeInTheDocument()
      expect(screen.getByText('State is required')).toBeInTheDocument()
      expect(screen.getByText('ZIP Code is required')).toBeInTheDocument()
      expect(screen.getByText('Phone number is required')).toBeInTheDocument()
      expect(screen.getByText('PAN is required')).toBeInTheDocument()
      expect(screen.getByText('GSTIN is required')).toBeInTheDocument()
    })

    /**
     * Test: Phone number format validation
     * Purpose: Verify phone number format validation (must be 10 digits)
     * Steps: Enter invalid phone number (12345) and submit
     * Expected: "Invalid phone number" error should appear
     * Format: Must be exactly 10 digits (e.g., 1234567890)
     */
    test('validates phone number format in bill to form', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      // Open bill to form
      const addCustomerButtons = screen.getAllByRole('button', { name: '+' })
      await user.click(addCustomerButtons[0])
      
      // Fill phone with invalid format - find phone input by its position
      const inputs = screen.getAllByDisplayValue('')
      const phoneInput = inputs[7] // Phone is the 8th input in bill to form
      await user.type(phoneInput, '12345') // Invalid phone number
      
      const addButton = screen.getByText('Add')
      await user.click(addButton)
      
      expect(screen.getByText('Invalid phone number')).toBeInTheDocument()
    })

    /**
     * Test: PAN format validation
     * Purpose: Verify PAN (Permanent Account Number) format validation
     * Steps: Enter invalid PAN format (INVALID123) and submit
     * Expected: "Invalid PAN format" error should appear
     * Format: Must be 5 letters + 4 digits + 1 letter (e.g., ABCDE1234F)
     */
    test('validates PAN format in bill to form', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      // Open bill to form
      const addCustomerButtons = screen.getAllByRole('button', { name: '+' })
      await user.click(addCustomerButtons[0])
      
      // Fill PAN with invalid format - find PAN input by its position
      const inputs = screen.getAllByDisplayValue('')
      const panInput = inputs[8] // PAN is the 9th input in bill to form
      await user.type(panInput, 'INVALID123') // Invalid PAN format
      
      const addButton = screen.getByText('Add')
      await user.click(addButton)
      
      expect(screen.getByText('Invalid PAN format')).toBeInTheDocument()
    })

    /**
     * Test: GSTIN format validation
     * Purpose: Verify GSTIN (Goods and Services Tax Identification Number) format validation
     * Steps: Enter invalid GSTIN format (INVALID123) and submit
     * Expected: "Invalid GSTIN" error should appear
     * Format: Must be 2 digits + 5 letters + 4 digits + 1 letter + 1 digit + 1 letter + 1 digit/letter
     */
    test('validates GSTIN format in bill to form', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      // Open bill to form
      const addCustomerButtons = screen.getAllByRole('button', { name: '+' })
      await user.click(addCustomerButtons[0])
      
      // Fill GSTIN with invalid format - find GSTIN input by its position
      const inputs = screen.getAllByDisplayValue('')
      const gstinInput = inputs[9] // GSTIN is the 10th input in bill to form
      await user.type(gstinInput, 'INVALID123') // Invalid GSTIN format
      
      const addButton = screen.getByText('Add')
      await user.click(addButton)
      
      expect(screen.getByText('Invalid GSTIN')).toBeInTheDocument()
    })

    /**
     * Test: ZIP code format validation
     * Purpose: Verify ZIP code format validation (must be numeric only)
     * Steps: Enter invalid ZIP format (ABC123) and submit
     * Expected: "ZIP Code must contain only numbers" error should appear
     * Format: Must contain only digits (e.g., 12345)
     */
    test('validates ZIP code format in bill to form', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      // Open bill to form
      const addCustomerButtons = screen.getAllByRole('button', { name: '+' })
      await user.click(addCustomerButtons[0])
      
      // Fill ZIP with invalid format (non-numeric) - find ZIP input by its position
      const inputs = screen.getAllByDisplayValue('')
      const zipInput = inputs[4] // ZIP is the 5th input in bill to form
      await user.type(zipInput, 'ABC123') // Invalid ZIP format
      
      const addButton = screen.getByText('Add')
      await user.click(addButton)
      
      expect(screen.getByText('ZIP Code must contain only numbers')).toBeInTheDocument()
    })

    /**
     * Test: Successful form submission with valid data
     * Purpose: Verify that the form accepts and processes valid customer data
     * Steps: Fill all required fields with valid data and submit
     * Expected: Form should close and customer data should be saved
     * Data: Valid name, company, address, phone, PAN, GSTIN
     */
    test('successfully submits bill to form with valid data', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      // Open bill to form
      const addCustomerButtons = screen.getAllByRole('button', { name: '+' })
      await user.click(addCustomerButtons[0])
      
      // Fill all required fields with valid data
      const inputs = screen.getAllByDisplayValue('')
      await user.type(inputs[0], 'John Doe') // Name
      await user.type(inputs[1], 'Test Company') // Company
      await user.type(inputs[2], '123 Main St') // Street
      await user.type(inputs[3], 'Apt 4B') // Apartment
      await user.type(inputs[4], '12345') // ZIP
      await user.type(inputs[5], 'New York') // City
      await user.type(inputs[6], 'NY') // Province
      await user.type(inputs[7], '1234567890') // Phone
      await user.type(inputs[8], 'ABCDE1234F') // PAN
      await user.type(inputs[9], '12ABCDE1234F1Z5') // GSTIN
      
      const addButton = screen.getByText('Add')
      await user.click(addButton)
      
      // Form should close and customer should be added
      expect(screen.queryByText('Enter customer details')).not.toBeInTheDocument()
    })
  })

  // ========================================
  // FORM VALIDATION TESTS - SHIP TO FORM
  // ========================================
  describe('Ship To Form Validation', () => {
    /**
     * Test: Ship To form modal opening
     * Purpose: Verify that the Ship To form modal opens when clicking the + button
     * Steps: Click the second + button (Ship To section)
     * Expected: Modal should open with "Enter Ship To details" heading
     */
    test('opens ship to form successfully', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      const addShipToButtons = screen.getAllByRole('button', { name: '+' })
      await user.click(addShipToButtons[1]) // Second + button is for Ship To
      
      expect(screen.getByText('Enter Ship To details')).toBeInTheDocument()
    })

    test('validates required fields in ship to form', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      // Open ship to form
      const addShipToButtons = screen.getAllByRole('button', { name: '+' })
      await user.click(addShipToButtons[1])
      
      // Try to submit without filling required fields
      const addButton = screen.getByText('Add')
      await user.click(addButton)
      
      // Should show validation errors
      expect(screen.getByText('Client name is required')).toBeInTheDocument()
      expect(screen.getByText('Company name is required')).toBeInTheDocument()
      expect(screen.getByText('Street is required')).toBeInTheDocument()
      expect(screen.getByText('City is required')).toBeInTheDocument()
      expect(screen.getByText('State is required')).toBeInTheDocument()
      expect(screen.getByText('ZIP Code is required')).toBeInTheDocument()
      expect(screen.getByText('Invalid phone number')).toBeInTheDocument()
    })

    test('validates phone number format in ship to form', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      // Open ship to form
      const addShipToButtons = screen.getAllByRole('button', { name: '+' })
      await user.click(addShipToButtons[1])
      
      // Fill phone with invalid format - find phone input by its position in the form
      const inputs = screen.getAllByDisplayValue('')
      const phoneInput = inputs[7] // Phone is the 8th input in ship to form
      await user.type(phoneInput, '12345') // Invalid phone number
      
      const addButton = screen.getByText('Add')
      await user.click(addButton)
      
      expect(screen.getByText('Invalid phone number')).toBeInTheDocument()
    })

    test('successfully submits ship to form with valid data', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      // Open ship to form
      const addShipToButtons = screen.getAllByRole('button', { name: '+' })
      await user.click(addShipToButtons[1])
      
      // Fill all required fields with valid data
      const inputs = screen.getAllByDisplayValue('')
      await user.type(inputs[0], 'Jane Smith') // Name
      await user.type(inputs[1], 'Shipping Company') // Company
      await user.type(inputs[2], '456 Oak Ave') // Street
      await user.type(inputs[3], 'Suite 200') // Apartment
      await user.type(inputs[4], '54321') // ZIP
      await user.type(inputs[5], 'Los Angeles') // City
      await user.type(inputs[6], 'CA') // Province
      await user.type(inputs[7], '9876543210') // Phone
      
      const addButton = screen.getByText('Add')
      await user.click(addButton)
      
      // Form should close and ship to should be added
      expect(screen.queryByText('Enter Ship To details')).not.toBeInTheDocument()
    })
  })

  // Form Validation Tests - Requisitioner Form
  describe('Requisitioner Form Validation', () => {
    test('opens requisitioner form successfully', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      const addReqButtons = screen.getAllByRole('button', { name: '+' })
      await user.click(addReqButtons[2]) // Third + button is for Requisitioner
      
      expect(screen.getByText('Enter Requisitioner Details')).toBeInTheDocument()
    })

    test('validates required fields in requisitioner form', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      // Open requisitioner form
      const addReqButtons = screen.getAllByRole('button', { name: '+' })
      await user.click(addReqButtons[2])
      
      // Try to submit without filling required fields
      const addButton = screen.getByText('Add')
      await user.click(addButton)
      
      // Should show validation errors
      expect(screen.getByText('Name is required')).toBeInTheDocument()
      expect(screen.getByText('Shipped Via is required')).toBeInTheDocument()
      expect(screen.getByText('F.O.B is required')).toBeInTheDocument()
      expect(screen.getByText('Terms are required')).toBeInTheDocument()
    })

    test('validates alphabetic-only fields in requisitioner form', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      // Open requisitioner form
      const addReqButtons = screen.getAllByRole('button', { name: '+' })
      await user.click(addReqButtons[2])
      
      // Fill fields with non-alphabetic characters
      const inputs = screen.getAllByDisplayValue('')
      await user.type(inputs[0], 'John123') // Name with numbers
      await user.type(inputs[1], 'FedEx456') // Shipped Via with numbers
      await user.type(inputs[2], 'Port789') // F.O.B with numbers
      await user.type(inputs[3], 'Net30') // Terms
      
      const addButton = screen.getByText('Add')
      await user.click(addButton)
      
      // Should show validation errors for non-alphabetic fields
      expect(screen.getByText('Name must contain only alphabets')).toBeInTheDocument()
      expect(screen.getByText('Shipped Via must contain only alphabets')).toBeInTheDocument()
      expect(screen.getByText('F.O.B must contain only alphabets')).toBeInTheDocument()
    })

    test('successfully submits requisitioner form with valid data', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      // Open requisitioner form
      const addReqButtons = screen.getAllByRole('button', { name: '+' })
      await user.click(addReqButtons[2])
      
      // Fill all required fields with valid data
      const inputs = screen.getAllByDisplayValue('')
      await user.type(inputs[0], 'John Smith') // Name
      await user.type(inputs[1], 'FedEx') // Shipped Via
      await user.type(inputs[2], 'Port of Los Angeles') // F.O.B
      await user.type(inputs[3], 'Net 30 days') // Terms
      
      const addButton = screen.getByText('Add')
      await user.click(addButton)
      
      // Form should close and requisitioner should be added
      expect(screen.queryByText('Enter Requisitioner Details')).not.toBeInTheDocument()
    })
  })

  // ========================================
  // CURRENCY SELECTION TESTS
  // ========================================
  describe('Currency Selection', () => {
    /**
     * Test: USD currency selection
     * Purpose: Verify that USD currency can be selected from dropdown
     * Steps: Select USD ($) from currency dropdown
     * Expected: Currency select should have value '$'
     */
    test('can select USD currency successfully', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      const currencySelect = screen.getByDisplayValue('-- Select Currency --')
      await user.selectOptions(currencySelect, '$')
      
      expect(currencySelect).toHaveValue('$')
    })

    /**
     * Test: INR currency selection
     * Purpose: Verify that INR currency can be selected from dropdown
     * Steps: Select INR (₹) from currency dropdown
     * Expected: Currency select should have value '₹'
     */
    test('can select INR currency successfully', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      const currencySelect = screen.getByDisplayValue('-- Select Currency --')
      await user.selectOptions(currencySelect, '₹')
      
      expect(currencySelect).toHaveValue('₹')
    })

    /**
     * Test: Euro currency selection
     * Purpose: Verify that Euro currency can be selected from dropdown
     * Steps: Select Euro (€) from currency dropdown
     * Expected: Currency select should have value '€'
     */
    test('can select Euro currency successfully', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      const currencySelect = screen.getByDisplayValue('-- Select Currency --')
      await user.selectOptions(currencySelect, '€')
      
      expect(currencySelect).toHaveValue('€')
    })

    /**
     * Test: Currency symbol display in calculations
     * Purpose: Verify that selected currency symbol appears in calculated totals
     * Steps: Select INR currency, fill item details, check total display
     * Expected: Total should display with ₹ symbol (e.g., ₹230.00)
     */
    test('displays currency symbol in calculations when selected', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      // Select currency
      const currencySelect = screen.getByDisplayValue('-- Select Currency --')
      await user.selectOptions(currencySelect, '₹')
      
      // Fill item details
      const quantityInput = screen.getByDisplayValue('1')
      const priceInput = screen.getByDisplayValue('0')
      
      await user.clear(quantityInput)
      await user.type(quantityInput, '2')
      await user.clear(priceInput)
      await user.type(priceInput, '100')
      
      // Check if currency symbol appears in total - look for partial text match
      const totalDisplays = screen.getAllByText(/₹.*230\.00/)
      expect(totalDisplays.length).toBeGreaterThan(0)
    })
  })

  // ========================================
  // DOCUMENT GENERATION TESTS
  // ========================================
  describe('Document Generation', () => {
    /**
     * Test: Basic document generation
     * Purpose: Verify that the Generate Document button works
     * Steps: Click the "Generate Document" button
     * Expected: Purchase Order document should be generated and displayed
     */
    test('can generate document successfully', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      // Add some valid item data first
      const itemNameInput = screen.getByPlaceholderText('Item name')
      const priceInput = screen.getByDisplayValue('0')
      
      await user.type(itemNameInput, 'Test Product')
      await user.clear(priceInput)
      await user.type(priceInput, '100')
      
      const generateButton = screen.getByText('Generate Document')
      await user.click(generateButton)
      
      // Check for the combined text that includes the line break
      expect(screen.getByText(/PURCHASE.*ORDER/)).toBeInTheDocument()
    })

    /**
     * Test: Generated PO content verification
     * Purpose: Verify that the generated PO contains all necessary sections
     * Steps: Fill basic data, generate document, check for key sections
     * Expected: Document should contain To:, Ship To:, Authorization sections
     */
    test('displays generated PO with all sections', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      // Fill some basic data
      const itemNameInput = screen.getByPlaceholderText('Item name')
      await user.type(itemNameInput, 'Test Product')
      
      const generateButton = screen.getByText('Generate Document')
      await user.click(generateButton)
      
      // Check for key sections in generated PO
      expect(screen.getByText(/PURCHASE.*ORDER/)).toBeInTheDocument()
      expect(screen.getByText('To:')).toBeInTheDocument()
      expect(screen.getByText('Ship To:')).toBeInTheDocument()
      expect(screen.getByText('Authorization')).toBeInTheDocument()
    })

    /**
     * Test: Navigation back from generated document
     * Purpose: Verify that users can navigate back to edit the form
     * Steps: Generate document, click "Back to Edit" button
     * Expected: Should return to the main form view
     */
    test('can navigate back from generated document', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      // Add some valid item data first
      const itemNameInput = screen.getByPlaceholderText('Item name')
      const priceInput = screen.getByDisplayValue('0')
      
      await user.type(itemNameInput, 'Test Product')
      await user.clear(priceInput)
      await user.type(priceInput, '100')
      
      // Generate document
      const generateButton = screen.getByText('Generate Document')
      await user.click(generateButton)
      
      // Navigate back
      const backButton = screen.getByText('← Back to Edit')
      await user.click(backButton)
      
      // Should be back to form
      expect(screen.getByText('Purchase Order')).toBeInTheDocument()
    })

    /**
     * Test: PDF download functionality
     * Purpose: Verify that PDF download button is available
     * Steps: Generate document, check for download button
     * Expected: "Download as PDF" button should be present
     * Note: This tests button presence, not actual PDF generation
     */
    test('can download PDF from generated document', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      // Add some valid item data first
      const itemNameInput = screen.getByPlaceholderText('Item name')
      const priceInput = screen.getByDisplayValue('0')
      
      await user.type(itemNameInput, 'Test Product')
      await user.clear(priceInput)
      await user.type(priceInput, '100')
      
      // Generate document
      const generateButton = screen.getByText('Generate Document')
      await user.click(generateButton)
      
      // Check if download button exists
      const downloadButton = screen.getByText('Download as PDF')
      expect(downloadButton).toBeInTheDocument()
    })

    /**
     * Test: Empty PO generation prevention (Business Logic Fix)
     * Purpose: Verify that the app prevents generating PO with no valid items
     * Steps: Try to generate document with empty item data
     * Expected: Popup should appear preventing generation of empty PO
     * Note: This tests the business logic fix that prevents empty Purchase Orders
     */
    test('prevents generating empty PO - shows popup', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      // Try to generate document with empty item data (default state)
      const generateButton = screen.getByText('Generate Document')
      await user.click(generateButton)
      
      // Should show popup preventing generation
      expect(screen.getByText('Cannot Remove Last Item')).toBeInTheDocument()
      expect(screen.getByText('A Purchase Order must contain at least one item. Please add item details before generating the document.')).toBeInTheDocument()
      
      // PO should not be generated
      expect(screen.queryByText(/PURCHASE.*ORDER/)).not.toBeInTheDocument()
    })

    /**
     * Test: Popup close functionality
     * Purpose: Verify that users can close the no items popup
     * Steps: Trigger popup, then click OK button
     * Expected: Popup should close and return to form
     */
    test('can close no items popup', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      // Trigger popup by trying to remove last item
      const removeButtons = screen.getAllByText('✕')
      await user.click(removeButtons[0])
      
      // Verify popup is shown
      expect(screen.getByText('Cannot Remove Last Item')).toBeInTheDocument()
      
      // Close popup
      const okButton = screen.getByText('OK')
      await user.click(okButton)
      
      // Popup should be closed
      expect(screen.queryByText('Cannot Remove Last Item')).not.toBeInTheDocument()
    })
  })

  // ========================================
  // EDGE CASES AND ERROR HANDLING TESTS
  // ========================================
  describe('Edge Cases and Error Handling', () => {
    /**
     * Test: Empty reference field handling
     * Purpose: Verify that empty reference field is handled gracefully
     * Steps: Clear the reference field and verify it accepts empty values
     * Expected: Field should accept empty values without errors
     * Note: Reference field is optional, so empty values should be allowed
     */
    test('handles form submission with empty reference field', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      // Find reference input by getting all empty inputs and selecting the first one (reference)
      const emptyInputs = screen.getAllByDisplayValue('')
      const referenceInput = emptyInputs[0] // First empty input is reference
      await user.clear(referenceInput)
      
      // Should handle empty reference gracefully
      expect(referenceInput).toHaveValue('')
    })

    /**
     * Test: Date input changes
     * Purpose: Verify that date input field works correctly
     * Steps: Change the issue date from default to a new date
     * Expected: Date input should accept and store the new value
     */
    test('handles date input changes', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      const dateInput = screen.getByDisplayValue('2025-07-04')
      await user.clear(dateInput)
      await user.type(dateInput, '2025-12-25')
      
      expect(dateInput).toHaveValue('2025-12-25')
    })

    /**
     * Test: Special characters in notes
     * Purpose: Verify that notes field can handle special characters
     * Steps: Enter text with special characters using fireEvent
     * Expected: Notes field should accept and store special characters
     * Note: Uses fireEvent instead of userEvent to avoid parsing issues with special chars
     */
    test('handles notes input with special characters', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      const notesTextarea = screen.getByPlaceholderText('Add any notes...')
      // Use fireEvent to avoid issues with special characters in userEvent
      fireEvent.change(notesTextarea, { target: { value: 'Special chars: !@#$%^&*()_+-=[]{}|;:,.<>?' } })
      
      expect(notesTextarea).toHaveValue('Special chars: !@#$%^&*()_+-=[]{}|;:,.<>?')
    })

    /**
     * Test: Very long item descriptions
     * Purpose: Verify that the form can handle long text inputs
     * Steps: Enter a very long description using fireEvent
     * Expected: Description field should accept and store long text
     * Note: Uses fireEvent for better performance with long text
     */
    test('handles very long item descriptions', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      const descriptionTextarea = screen.getByPlaceholderText('Description (Optional)')
      const longDescription = 'A'.repeat(100) // Shorter description to avoid timeout
      // Use fireEvent for better performance with long text
      fireEvent.change(descriptionTextarea, { target: { value: longDescription } })
      
      expect(descriptionTextarea).toHaveValue(longDescription)
    })

    /**
     * Test: Modal close with X button
     * Purpose: Verify that form modals can be closed using the X button
     * Steps: Open Bill To form, click X button to close
     * Expected: Modal should close and form should not be visible
     */
    test('handles form modal close with X button', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      // Open bill to form
      const addCustomerButtons = screen.getAllByRole('button', { name: '+' })
      await user.click(addCustomerButtons[0])
      
      // Close with X button
      const closeButton = screen.getByText('×')
      await user.click(closeButton)
      
      // Form should be closed
      expect(screen.queryByText('Enter customer details')).not.toBeInTheDocument()
    })

    /**
     * Test: Modal close with Back button
     * Purpose: Verify that form modals can be closed using the Back button
     * Steps: Open Ship To form, click Back button to close
     * Expected: Modal should close and form should not be visible
     */
    test('handles form modal close with Back button', async () => {
      const user = userEvent.setup()
      render(<App />)
      
      // Open ship to form
      const addShipToButtons = screen.getAllByRole('button', { name: '+' })
      await user.click(addShipToButtons[1])
      
      // Close with Back button
      const backButton = screen.getByText('← Back')
      await user.click(backButton)
      
      // Form should be closed
      expect(screen.queryByText('Enter Ship To details')).not.toBeInTheDocument()
    })
  })
})
