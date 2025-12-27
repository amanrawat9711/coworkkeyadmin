// googleChartsLoader.js
export const loadGoogleCharts = () => {
  return new Promise((resolve) => {
    if (window.google && window.google.charts) {
      window.google.charts.load('current', { packages: ['corechart'] });
      window.google.charts.setOnLoadCallback(resolve);
    } else {
      const script = document.createElement('script');
      script.src = 'https://www.gstatic.com/charts/loader.js';
      script.onload = () => {
        window.google.charts.load('current', { packages: ['corechart'] });
        window.google.charts.setOnLoadCallback(resolve);
      };
      document.head.appendChild(script);
    }
  });
};