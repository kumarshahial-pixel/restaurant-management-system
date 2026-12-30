import { createContext, useContext, useEffect, useState } from 'react';

const CartContext = createContext();

export const CartProvider = ({ children }) => {
  const [cartItems, setCartItems] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('chilli_cart')) || [];
    } catch {
      return [];
    }
  });
  const [tableNumber, setTableNumber] = useState(() => localStorage.getItem('chilli_table') || '');

  useEffect(() => {
    localStorage.setItem('chilli_cart', JSON.stringify(cartItems));
  }, [cartItems]);

  useEffect(() => {
    if (tableNumber) localStorage.setItem('chilli_table', tableNumber);
    else localStorage.removeItem('chilli_table');
  }, [tableNumber]);

  const addToCart = (food, quantity = 1, customizations = [], specialInstructions = '', portion = 'Regular', selectedVariant = null) => {
    let basePrice = food.discountPrice > 0 ? food.discountPrice : food.price;
    let resolvedPortion = portion;
    let variantName = '';

    if (selectedVariant && selectedVariant.name) {
      basePrice = Number(selectedVariant.price);
      resolvedPortion = selectedVariant.name;
      variantName = selectedVariant.name;
    } else if (portion === 'Half' && food.halfPrice > 0) {
      basePrice = food.halfPrice;
    } else if (portion === 'Full' && food.fullPrice > 0) {
      basePrice = food.fullPrice;
    }
    const extra = customizations.reduce((s, c) => s + (c.extraPrice || 0), 0);
    const unitPrice = Number(basePrice) + extra;
    const key = `${food._id}-${resolvedPortion}-${JSON.stringify(customizations)}`;

    setCartItems((prev) => {
      const idx = prev.findIndex((i) => i.key === key);
      if (idx > -1) {
        const updated = [...prev];
        updated[idx].quantity += quantity;
        if (specialInstructions) updated[idx].specialInstructions = specialInstructions;
        return updated;
      }
      return [
        ...prev,
        {
          key,
          food: food._id,
          name: resolvedPortion !== 'Regular' ? `${food.name} (${resolvedPortion})` : food.name,
          image: food.image,
          price: unitPrice,
          portion: resolvedPortion,
          variantName,
          dietaryType: food.dietaryType,
          quantity,
          customizations,
          specialInstructions,
        },
      ];
    });
  };

  const updateQty = (key, qty) => {
    if (qty <= 0) {
      setCartItems((prev) => prev.filter((i) => i.key !== key));
      return;
    }
    setCartItems((prev) => prev.map((i) => (i.key === key ? { ...i, quantity: qty } : i)));
  };

  const removeFromCart = (key) => {
    setCartItems((prev) => prev.filter((i) => i.key !== key));
  };

  const clearCart = () => setCartItems([]);

  const subtotal = cartItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const totalCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        cartItems,
        addToCart,
        updateQty,
        removeFromCart,
        clearCart,
        subtotal,
        totalCount,
        tableNumber,
        setTableNumber,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);
