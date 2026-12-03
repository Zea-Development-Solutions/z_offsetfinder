---@script core/client/classes/nui.lua

---@class NotificationStruct
---@field setTitle string
---@field setDescription string
---@field setType string

---@class Nui
---@field focus fun(focus: boolean, cursor: boolean)
---@field notification fun(setTimeout: integer, notificationData: NotificationStruct)

Nui = Nui or {}

------------- # ------------- # ------------- # ------------- # ------------- # ------------- # ------------- # -------------

---@param focus boolean
---@param cursor boolean
local function set_focus(focus, cursor)
    SetNuiFocus(focus, cursor)
end

Nui.focus = set_focus

---@param timeout integer
---@param notification_data NotificationStruct
local function create_notification(timeout, notification_data)
    SendNUIMessage({
        type = 'notification',
        load = {
            setTimeout = timeout,
            setTitle = notification_data.setTitle,
            setDescription = notification_data.setDescription,
            setType = notification_data.setType
        }
    })
end

Nui.notification = create_notification

---@param keybinds table | nil
local function display_keybinds(keybinds)
    if keybinds == nil then
        SendNUIMessage({
            type = 'keybinds-hide',
        })
        return
    end

    SendNUIMessage({
        type = 'keybinds-show',
        load = {
            setContext = keybinds,
        }
    })
end

Nui.keybinds = display_keybinds

local pending_copy = nil

local function copy_to_clipboard(text)
    pending_copy = text
    print(("[%s] offset: %s"):format(Resource.name, text))

    SendNUIMessage({
        type = 'copy',
        load = text,
    })
end

Nui.copy = copy_to_clipboard

RegisterNUICallback('copyResult', function(data, cb)
    cb('ok')

    local text = pending_copy
    pending_copy = nil
    if not text then
        return
    end

    if data and data.ok then
        return Nui.notification(2500, {
            setTitle = "Success",
            setDescription = "Copied to your clipboard! Please use CTRL+V.",
            setType = Enum.eNotificationTypes.success,
        })
    end

    SendNUIMessage({
        type = 'copy-fallback',
        load = text,
    })
    Nui.focus(true, true)
end)

RegisterNUICallback('copyFallbackCopied', function(_, cb)
    cb('ok')

    Nui.notification(2500, {
        setTitle = "Success",
        setDescription = "Copied to your clipboard! Please use CTRL+V.",
        setType = Enum.eNotificationTypes.success,
    })
end)

RegisterNUICallback('copyFallbackClosed', function(_, cb)
    cb('ok')
    Nui.focus(false, false)
end)

AddEventHandler('onResourceStop', function(resource)
    if resource == Resource.name then
        SetNuiFocus(false, false)
    end
end)

------------- # ------------- # ------------- # ------------- # ------------- # ------------- # ------------- # -------------
