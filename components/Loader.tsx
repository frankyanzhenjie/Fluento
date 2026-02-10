import React from 'react';

export const Loader = () => {
  return (
    <div className="flex space-x-2 justify-center items-center h-20">
      <div className="w-3 h-3 bg-pop-green rounded-full animate-bounce [animation-delay:-0.3s]"></div>
      <div className="w-3 h-3 bg-pop-blue rounded-full animate-bounce [animation-delay:-0.15s]"></div>
      <div className="w-3 h-3 bg-pop-yellow rounded-full animate-bounce"></div>
    </div>
  );
};
