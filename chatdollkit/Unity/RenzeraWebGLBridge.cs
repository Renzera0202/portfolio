using ChatdollKit.Dialog;
using ChatdollKit.IO;
using ChatdollKit.Model;
using Cysharp.Threading.Tasks;
using UnityEngine;

namespace Renzera.ChatdollKit
{
    /// <summary>
    /// Minimal, allow-listed bridge for text prompts from the same-origin CRM page.
    /// This component intentionally does not expose CRM records or privileged actions.
    /// Attach it to the same GameObject as ChatdollKit's AIAvatar components.
    /// </summary>
    [DisallowMultipleComponent]
    public sealed class RenzeraWebGLBridge : MonoBehaviour
    {
        [SerializeField] private JavaScriptMessageHandler messageHandler;
        [SerializeField] private DialogPriorityManager dialogPriorityManager;
        [SerializeField] private ModelRequestBroker modelRequestBroker;
        [SerializeField, Range(40, 1000)] private int maxPromptCharacters = 500;

        private void Awake()
        {
            messageHandler = messageHandler != null ? messageHandler : GetComponent<JavaScriptMessageHandler>();
            dialogPriorityManager = dialogPriorityManager != null ? dialogPriorityManager : GetComponent<DialogPriorityManager>();
            modelRequestBroker = modelRequestBroker != null ? modelRequestBroker : GetComponent<ModelRequestBroker>();

            if (messageHandler == null || dialogPriorityManager == null || modelRequestBroker == null)
            {
                Debug.LogError("RenzeraWebGLBridge requires JavaScriptMessageHandler, DialogPriorityManager, and ModelRequestBroker on this GameObject.");
                enabled = false;
                return;
            }

            messageHandler.OnDataReceived = HandleMessageAsync;
        }

        private UniTask HandleMessageAsync(ExternalInboundMessage message)
        {
            if (message == null || string.IsNullOrWhiteSpace(message.Endpoint) || string.IsNullOrWhiteSpace(message.Operation))
                return UniTask.CompletedTask;

            // Only allow plain text dialog starts. No model control or queue clearing from the web page.
            if (message.Endpoint != "dialog" || message.Operation != "start")
            {
                Debug.LogWarning("Renzera bridge rejected an unsupported command.");
                return UniTask.CompletedTask;
            }

            var prompt = (message.Text ?? string.Empty).Trim();
            if (prompt.Length == 0 || prompt.Length > maxPromptCharacters)
            {
                Debug.LogWarning("Renzera bridge rejected an empty or oversized prompt.");
                return UniTask.CompletedTask;
            }

            dialogPriorityManager.SetRequest(prompt, null, 0);
            return UniTask.CompletedTask;
        }
    }
}