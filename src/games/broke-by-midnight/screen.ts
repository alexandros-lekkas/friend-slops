/** The casino has its own buttons and styles. The plaza remains underneath, with its room and voice chat. */
export const hall = document.createElement('div');
hall.id = 'casino';
hall.hidden = true;
const screenRoot = hall.attachShadow({ mode: 'open' });
export { screenRoot as screen };
