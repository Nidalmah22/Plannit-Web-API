import React from "react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error("PLANNIT ErrorBoundary caught:", error, info);
  }

  render() {
    if (this.state.hasError) {
      const isAr = document.documentElement.lang === "ar";
      return (
        <div className="min-h-[100dvh] flex items-center justify-center p-6 bg-[#fcfcfd] dark:bg-[#070414] text-center">
          <div className="max-w-md w-full bg-white dark:bg-[#150c2e] border border-purple-100 dark:border-purple-500/30 rounded-3xl p-8 shadow-xl">
            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-purple-100 dark:bg-purple-500/20 text-[#8c3ddd] dark:text-fuchsia-300 flex items-center justify-center text-2xl">
              ✦
            </div>
            <h1 className="text-lg font-extrabold text-gray-900 dark:text-white mb-2">
              {isAr ? "حدث خطأ غير متوقع" : "Something went wrong"}
            </h1>
            <p className="text-sm text-gray-500 dark:text-purple-200/75 mb-6">
              {isAr
                ? "نعتذر عن هذا الخلل. أعد تحميل التطبيق للمتابعة بأمان."
                : "An unexpected error occurred. Reload to continue safely."}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white font-bold text-sm shadow-cosmic"
            >
              {isAr ? "إعادة التحميل" : "Reload App"}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
