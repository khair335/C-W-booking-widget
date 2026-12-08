/**
 * Utility functions for restoring booking data after payment
 */

import {
  updateBasicInfo,
  updateCustomerDetails,
  updateSelectedPromotion,
  updateSpecialRequests,
  addSuccessBookingData,
} from '../store/bookingSlice';

/**
 * Restore booking data from localStorage after payment redirect
 * @returns {Object|null} Restored booking data or null if none exists
 */
export const restoreBookingData = () => {
  try {
    const savedData = localStorage.getItem('pendingBookingData');
    if (savedData) {
      const bookingData = JSON.parse(savedData);
      console.log('✓ Restored booking data from localStorage:', bookingData);
      return bookingData;
    }
  } catch (error) {
    console.error('Error restoring booking data:', error);
  }
  return null;
};

/**
 * Check if drink payment was completed and get drink info
 * @returns {Object|null} { drinkName, drinkAmount } or null
 */
export const getDrinkPaymentInfo = () => {
  try {
    console.log('🔍 Checking drink payment info...');
    
    const drinkPurchased = localStorage.getItem('drinkPurchased');
    const drinkName = localStorage.getItem('drinkName');
    const drinkAmount = localStorage.getItem('drinkAmount');
    const paymentSessionId = localStorage.getItem('paymentSessionId');
    
    console.log('🔑 localStorage keys:', {
      drinkPurchased,
      drinkName,
      drinkAmount,
      paymentSessionId
    });
    
    if (drinkPurchased === 'true') {
      if (drinkName && drinkAmount) {
        console.log('✅ Drink payment confirmed:', drinkName, drinkAmount, paymentSessionId);
        return {
          drinkName,
          drinkAmount: parseFloat(drinkAmount),
          paymentSessionId: paymentSessionId || 'N/A'
        };
      } else {
        console.log('⚠️  Drink purchased but missing name or amount');
      }
    } else {
      console.log('ℹ️  No drink purchased (drinkPurchased !== "true")');
    }
  } catch (error) {
    console.error('❌ Error getting drink payment info:', error);
  }
  return null;
};

/**
 * Build special requests text with drink info
 * @param {string} existingRequests - Existing special requests
 * @param {Object} drinkInfo - { drinkName, drinkAmount, paymentSessionId }
 * @param {number} children - Number of children
 * @returns {string} Combined special requests
 */
export const buildSpecialRequestsWithDrink = (existingRequests, drinkInfo, children = 0) => {
  if (!drinkInfo) return existingRequests;

  console.log('🔧 Building Special Requests:', { existingRequests, drinkInfo, children });

  // Build drink info text with session ID
  const drinkText = `Pre-ordered: ${drinkInfo.drinkName} - £${drinkInfo.drinkAmount.toFixed(2)} (Session ID: ${drinkInfo.paymentSessionId || 'N/A'})`;

  // Handle children prefix if needed
  const childrenPrefix = children > 0 ? `Includes ${children} children` : '';

  console.log('📝 Drink text:', drinkText);
  console.log('👶 Children prefix:', childrenPrefix || '(none)');

  let combinedRequests = '';

  if (childrenPrefix && existingRequests) {
    // Has children and existing requests
    // Remove old children prefix if it exists
    const cleanedRequests = existingRequests
      .replace(/^Includes \d+ children(?: - )?/, '')
      .replace(/Pre-ordered: .+? - £[\d.]+ \(Session ID: [^)]+\)(?: - )?/, '')
      .replace(/Pre-ordered: .+? - £[\d.]+(?: - )?/, '');
    combinedRequests = `${childrenPrefix} - ${drinkText}${cleanedRequests ? ` - ${cleanedRequests}` : ''}`;
    console.log('✅ Case 1: Children + Existing requests');
  } else if (childrenPrefix) {
    // Has children but no existing requests
    combinedRequests = `${childrenPrefix} - ${drinkText}`;
    console.log('✅ Case 2: Children only');
  } else if (existingRequests) {
    // No children but has existing requests
    if (
      drinkInfo.paymentSessionId &&
      drinkInfo.paymentSessionId !== 'N/A' &&
      existingRequests.includes(drinkInfo.paymentSessionId)
    ) {
      combinedRequests = existingRequests;
      console.log('⚠️  Case 4: This payment session already in requests, skipping');
    } else if (existingRequests.includes('Pre-ordered:')) {
      combinedRequests = `${existingRequests} - ${drinkText}`;
      console.log('✅ Case 3b: Appending additional pre-order');
    } else {
      combinedRequests = `${drinkText}\n${existingRequests}`;
      console.log('✅ Case 3: Existing requests only');
    }
  } else {
    // No children and no existing requests
    combinedRequests = drinkText;
    console.log('✅ Case 5: Drink only');
  }

  console.log('✨ Final Special Requests:', combinedRequests);
  return combinedRequests;
};

/**
 * Clear drink payment flags from localStorage (keep booking data)
 */
export const clearDrinkPaymentFlags = () => {
  try {
    localStorage.removeItem('drinkPurchased');
    localStorage.removeItem('drinkName');
    localStorage.removeItem('drinkAmount');
    localStorage.removeItem('paymentSessionId');
    console.log('✓ Cleared drink payment flags');
  } catch (error) {
    console.error('Error clearing drink payment flags:', error);
  }
};

/**
 * Clear all booking and payment data from localStorage
 * Call this after successful booking submission
 */
export const clearAllBookingData = () => {
  try {
    localStorage.removeItem('pendingBookingData');
    localStorage.removeItem('bookingReference');
    localStorage.removeItem('awaitingPayment');
    localStorage.removeItem('drinkPurchased');
    localStorage.removeItem('drinkName');
    localStorage.removeItem('drinkAmount');
    localStorage.removeItem('paymentSessionId');
    console.log('✓ Cleared all booking data from localStorage');
  } catch (error) {
    console.error('Error clearing booking data:', error);
  }
};

/**
 * Complete restoration workflow for Details pages
 * Returns data to populate form fields
 * @param {Object} currentCustomerDetails - Current Redux customer details
 * @param {string} currentSpecialRequests - Current Redux special requests
 * @param {number} children - Number of children in booking
 * @returns {Object} { customerDetails, specialRequests, shouldUpdate }
 */
export const restoreBookingAfterPayment = (currentCustomerDetails, currentSpecialRequests, children = 0) => {
  console.log('🔄 Starting restoration process..');
  
  // Check for restored booking data
  const restoredData = restoreBookingData();
  console.log('📦 Restored Data:', restoredData);
  
  // Check for drink payment
  const drinkInfo = getDrinkPaymentInfo();
  console.log('🍺 Drink Info:', drinkInfo);

  let shouldUpdate = false;
  let customerDetails = currentCustomerDetails;
  let specialRequests = currentSpecialRequests;

  // Use children from restored data if available (convert to number)
  const childrenCount = restoredData?.children ? parseInt(restoredData.children, 10) : children;
  console.log('👶 Children Count:', { original: restoredData?.children, converted: childrenCount, current: children });

  // Restore customer details if available
  if (restoredData) {
    customerDetails = {
      FirstName: restoredData.firstName || restoredData.name?.split(' ')[0] || '',
      Surname: restoredData.surname || restoredData.name?.split(' ').slice(1).join(' ') || '',
      Email: restoredData.email || '',
      Mobile: restoredData.phone || '',
      MobileCountryCode: restoredData.mobileCountryCode || '+44',
      Birthday: restoredData.birthday || '',
    };
    specialRequests = restoredData.specialRequests || '';
    shouldUpdate = true;
  }
  console.log("specialRequests_001",specialRequests)
  // Add drink info to special requests if payment was completed
  if (drinkInfo) {
    // Use the children count from restored data, not from current Redux state
    specialRequests = buildSpecialRequestsWithDrink(specialRequests, drinkInfo, childrenCount);
    clearDrinkPaymentFlags();
    shouldUpdate = true;
    console.log("specialRequests_002",specialRequests,drinkInfo)
  }

  return {
    customerDetails,
    specialRequests,
    shouldUpdate,
    restoredData
  };
};

/**
 * Restore modify-flow booking state after a Stripe drink payment.
 * Returns true if pending booking data or a completed drink payment was applied.
 */
export const restoreBookingStateAfterDrinkPayment = (dispatch, currentState = {}) => {
  try {
    const savedData = localStorage.getItem('pendingBookingData');
    const bookingData = savedData ? JSON.parse(savedData) : null;
    const drinkInfo = getDrinkPaymentInfo();

    if (!bookingData && !drinkInfo) {
      return false;
    }

    if (bookingData && !bookingData.isModify && !drinkInfo) {
      return false;
    }

    if (bookingData) {
      dispatch(updateBasicInfo({
        date: bookingData.date || currentState.date,
        time: bookingData.time || currentState.time,
        adults: bookingData.adults !== undefined ? bookingData.adults : currentState.adults,
        children: bookingData.children !== undefined ? bookingData.children : currentState.children,
        returnBy: bookingData.returnBy,
        pubType: bookingData.pubType || bookingData.restaurant,
      }));

      dispatch(updateCustomerDetails({
        FirstName: bookingData.firstName || '',
        Surname: bookingData.surname || '',
        Email: bookingData.email || '',
        Mobile: bookingData.phone || '',
        MobileCountryCode: bookingData.mobileCountryCode || '+44',
        Birthday: bookingData.birthday || '',
      }));

      const promotionPayload = bookingData.selectedPromotion
        || ((bookingData.PromotionId || bookingData.PromotionName)
            ? { Id: bookingData.PromotionId || null, Name: bookingData.PromotionName || null }
            : null);
      if (promotionPayload) {
        dispatch(updateSelectedPromotion(promotionPayload));
      }

      if (bookingData.successBookingData) {
        dispatch(addSuccessBookingData(bookingData.successBookingData));
      }
    }

    const existingRequests = bookingData?.specialRequests || currentState.specialRequests || '';
    const childrenCount = parseInt(bookingData?.children ?? currentState.children ?? 0, 10) || 0;

    if (drinkInfo) {
      dispatch(updateSpecialRequests(buildSpecialRequestsWithDrink(existingRequests, drinkInfo, childrenCount)));
    } else if (bookingData?.specialRequests != null) {
      dispatch(updateSpecialRequests(bookingData.specialRequests));
    }

    return true;
  } catch (error) {
    console.error('Error restoring booking after drink payment:', error);
    return false;
  }
};

