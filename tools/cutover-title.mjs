/** A page title is the game's name, or that name then a colon and the rest. Friend Slops and Hungry Totem stay distinct. */
export const namedTitle = (title, name) => typeof title === 'string' && (title === name || title.startsWith(name + ':'));
