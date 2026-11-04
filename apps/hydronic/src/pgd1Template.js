export const PGD1_TEMPLATE = `<?xml version="1.0" encoding="utf-8"?>
<Worksheet Name="02_Main" Version="1.0.0">
  <Mask Name="Main" Type="Normal" X="0" Y="4">
    <Fields>
      <Field Type="Image" Name="Image_1" Row="0" Column="0" Content="BLACK_ROWS_132X8.BMP" />
      <Field Type="Text" Name="Text_2" Row="0" Column="2" Content="/" />
      <Field Type="Text" Name="Text_3" Row="0" Column="5" Content="/" />
      <Field Type="Text" Name="Text_4" Row="0" Column="19" Content=":" />
      <Field Type="Variable" Name="Variable_1" Row="0" Column="0" Content="Date1" Class="CL_UINT" Format="o2z" Min="0" Max="99" />
      <Field Type="Variable" Name="Variable_2" Row="0" Column="3" Content="Date2" Class="CL_UINT" Format="o2z" Min="0" Max="99" />
      <Field Type="Variable" Name="Variable_3" Row="0" Column="6" Content="Date3" Class="CL_UINT" Format="o2z" Min="0" Max="99" />
      <Field Type="Variable" Name="Variable_4" Row="0" Column="20" Content="GeneralMng.Minute" Class="CL_UINT" Format="o2z" Min="0" Max="99" />
      <Field Type="Variable" Name="Variable_5" Row="0" Column="17" Content="GeneralMng.Hour" Class="CL_UINT" Format="o2z" Min="0" Max="99" />
      <Field Type="Image" Name="Image_2" Row="6" Column="16" Content="Black_.bmp" />
      <Field Type="Variable" Name="Variable_7" Row="6" Column="17" Content="IdxImgQM" Class="IdxImgQM" Format="o1" Min="0" Max="9" />
      <Field Type="Image" Name="Image_4" Row="6" Column="20" Content="UpDown2.bmp" />
      <Field Type="Variable" Name="Variable_8" Row="0" Column="11" Content="GeneralMng.DayOfWeek" Class="DayOfWeekShort" Format="o1" Min="0" Max="9" />
{{TITLE}}
    </Fields>
    <KeyBindings>
      <KeyBinding Key="PRG" BindOn="GotoMainMenu" />
      <KeyBinding Key="UP" BindOn="QuickMenuUP" />
      <KeyBinding Key="DOWN" BindOn="QuickMenuDOWN" />
      <KeyBinding Key="ENTER" BindOn="QuickMenuENT" />
    </KeyBindings>
  </Mask>
  <Loop Name="STARTUP" Type="Normal" X="0" Y="0">
    <Mask Name="CarelLogo" Type="Normal" X="0" Y="1">
      <Fields>
        <Field Type="Image" Name="Image" Row="1" Column="0" Content="T3 Tech Logo PLC.bmp" />
        <Field Type="Text" Name="Text" Row="7" Column="4" Content="T3-Tech d.o.o" />
      </Fields>
      <KeyBindings>
        <KeyBinding Key="ALARM" BindOn="DoNothing" />
        <KeyBinding Key="ESC" BindOn="DoNothing" />
        <KeyBinding Key="PRG" BindOn="DoNothing" />
      </KeyBindings>
    </Mask>
    <Mask Name="Language" Type="Normal" X="0" Y="2">
      <Fields>
        <Field Type="Image" Name="Image_1" Row="0" Column="0" Content="BLACK_ROWS_132X8.BMP" />
        <Field Type="Image" Name="Image_2" Row="7" Column="0" Content="BLACK_ROWS_132X8.BMP" />
        <Field Type="Variable" Name="Variable_7" Row="7" Column="20" Content="LangTime" Class="CL_INT" Format="o2" Min="0" Max="99" />
        <Field Type="Text" Name="Text_1" Row="0" Column="0" Content="Language" />
        <Field Type="Text" Name="Text_2" Row="2" Column="0" Content="Language:" />
        <Field Type="Text" Name="Text_3" Row="2" Column="12" Content="ENGLISH" />
        <Field Type="Text" Name="Text_4" Row="4" Column="0" Content="ENTER to change" />
        <Field Type="Text" Name="Text_5" Row="5" Column="0" Content="ESC to confirm" />
        <Field Type="Text" Name="Text_6" Row="7" Column="0" Content="Show mask time" />
      </Fields>
      <KeyBindings>
        <KeyBinding Key="ENTER" BindOn="Lang_UP" />
        <KeyBinding Key="ESC" BindOn="GotoMain" />
      </KeyBindings>
    </Mask>
  </Loop>
  <Loop Name="ONOFF" Type="Normal" X="0" Y="5">
  </Loop>
  <Loop Name="SET" Type="Normal" X="1" Y="5">
  </Loop>
  <Loop Name="INFO" Type="Normal" X="2" Y="5">
  </Loop>
  <Mask Name="EndDefault" Type="Normal" X="2" Y="1" Color="WhiteSmoke">
    <Fields>
      <Field Type="Image" Name="Image_1" Row="0" Column="0" Content="BLACK_ROWS_132X8.BMP" />
      <Field Type="Text" Name="Text_1" Row="2" Column="3" Content=" INITIALIZATION" />
      <Field Type="Text" Name="Text_2" Row="3" Column="4" Content="  COMPLETED" />
      <Field Type="Image" Name="Image_2" Row="7" Column="0" Content="BLACK_ROWS_132X8.BMP" />
      <Field Type="Text" Name="Text_3" Row="5" Column="1" Content=" Wait for automatic " />
      <Field Type="Text" Name="Text_4" Row="6" Column="0" Content="  application startup" />
      <Field Type="Text" Name="Text_5" Row="0" Column="0" Content="ATTENTION!" />
    </Fields>
    <KeyBindings>
      <KeyBinding Key="ALARM" BindOn="DoNothing" />
      <KeyBinding Key="ESC" BindOn="DoNothing" />
      <KeyBinding Key="PRG" BindOn="DoNothing" />
    </KeyBindings>
  </Mask>
  <Mask Name="InsertManuf" Type="Normal" X="3" Y="2">
    <Fields>
      <Field Type="Image" Name="Image_1" Row="7" Column="0" Content="BLACK_ROWS_132X8.BMP" />
      <Field Type="Text" Name="Text_1" Row="0" Column="0" Content="Access rights" />
      <Field Type="Text" Name="Text_2" Row="2" Column="0" Content="Insert Manufacturer" />
      <Field Type="Text" Name="Text_3" Row="3" Column="0" Content="password to modify" />
      <Field Type="Text" Name="Text_4" Row="4" Column="0" Content="Manuf parameters" />
      <Field Type="Image" Name="Image_2" Row="0" Column="0" Content="BLACK_ROWS_132X8.BMP" />
      <Field Type="Text" Name="Text_5" Row="7" Column="0" Content="Press ESC to back" />
      <Field Type="Text" Name="Text_6" Row="5" Column="0" Content=" " />
    </Fields>
    <KeyBindings>
      <KeyBinding Key="ESC" BindOn="EscDummyManuf" />
    </KeyBindings>
  </Mask>
  <Mask Name="InsertService" Type="Normal" X="3" Y="1">
    <Fields>
      <Field Type="Image" Name="Image_1" Row="0" Column="0" Content="BLACK_ROWS_132X8.BMP" />
      <Field Type="Image" Name="Image_2" Row="7" Column="0" Content="BLACK_ROWS_132X8.BMP" />
      <Field Type="Text" Name="Text_1" Row="0" Column="0" Content="Access rights" />
      <Field Type="Text" Name="Text_2" Row="2" Column="0" Content="Insert Service" />
      <Field Type="Text" Name="Text_3" Row="3" Column="0" Content="password to modify" />
      <Field Type="Text" Name="Text_4" Row="4" Column="0" Content="Service parameters" />
      <Field Type="Text" Name="Text_5" Row="7" Column="0" Content="Press ESC to back" />
    </Fields>
    <KeyBindings>
      <KeyBinding Key="ESC" BindOn="EscDummyService" />
    </KeyBindings>
  </Mask>
  <Mask Name="TurnOffUnit" Type="Normal" X="2" Y="2">
    <Fields>
      <Field Type="Text" Name="Text" Row="2" Column="0" Content="Turn off the unit" />
      <Field Type="Text" Name="Text_2" Row="3" Column="0" Content="to change unit" />
      <Field Type="Text" Name="Text_3" Row="4" Column="0" Content="settings" />
      <Field Type="Text" Name="Text_4" Row="7" Column="0" Content="Press ESC to back" />
      <Field Type="Text" Name="Text_5" Row="0" Column="0" Content="ATTENTION!" />
      <Field Type="Image" Name="Image" Row="0" Column="0" Content="BLACK_ROWS_132X8.BMP" />
      <Field Type="Image" Name="Image_2" Row="7" Column="0" Content="BLACK_ROWS_132X8.BMP" />
    </Fields>
    <KeyBindings>
      <KeyBinding Key="ESC" BindOn="EscDummyService" />
    </KeyBindings>
  </Mask>
  <Mask Name="MemoryErrorMask" Type="Normal" X="3" Y="3" Color="245, 245, 245">
    <Fields>
      <Field Type="Image" Name="Image_1" Row="0" Column="0" Content="BLACK_ROWS_132X8.BMP" />
      <Field Type="Image" Name="Image_2" Row="7" Column="0" Content="BLACK_ROWS_132X8.BMP" />
      <Field Type="Text" Name="Text" Row="0" Column="0" Content="ATTENTION!" />
      <Field Type="Text" Name="Text_2" Row="1" Column="1" Content="   Memory erasing" />
      <Field Type="Text" Name="Text_3" Row="2" Column="7" Content="required" />
      <Field Type="Text" Name="Text_4" Row="4" Column="0" Content="1. Press Enter+Alarm" />
      <Field Type="Text" Name="Text_5" Row="5" Column="0" Content="2. Application" />
      <Field Type="Text" Name="Text_6" Row="6" Column="0" Content="3. Wipe Retain" />
    </Fields>
    <KeyBindings />
  </Mask>
</Worksheet>
`;
