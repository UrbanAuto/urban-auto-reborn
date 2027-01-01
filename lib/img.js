// Аукціони віддають великі фото (до 340 КБ). Для картки в списку беремо меншу копію того самого знімка.
export const cardImg = (u) => (u || '').replace('_hrs.jpg', '_ful.jpg')
  .replace(/(vis\.iaai\.com\/resizer\?[^#]*)width=845&height=633/, '$1width=640&height=480');
