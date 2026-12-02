// Muddatli to'lov hisobi (ilova ham, bot ham shu faylni ishlatadi).
// Foiz: src/products.json -> installment.monthlyRate (oyiga, oddiy foiz). Hozir 2% — o'z shartingizga almashtiring.
export const calcInstallment = (price, months, rate) => {
  const total = Math.round(price * (1 + rate * months));
  return { months, total, monthly: Math.ceil(total / months) };
};
